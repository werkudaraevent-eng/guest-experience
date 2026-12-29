import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuthConfig, readSession, SESSION_COOKIE } from "@/lib/admin-token";
import { asCategory, type EmployeeCategory } from "@/lib/employees";
import { isEmailLike, LOGIN_NAME, loginSlug, normalizeLoginName } from "@/lib/pra-wam/login-name";
import { praWamPath } from "@/lib/routes";
import { photoColumnMissing, photoPath } from "@/lib/pra-wam/photo";
import { escapeLike } from "@/lib/pra-wam/reset-requests";
import { praWamRoles, type PraWamRole } from "@/lib/pra-wam/roles";
import { PRA_WAM_COOKIE, PRA_WAM_SESSION_TTL_SECONDS, praWamSecret, signPraWamSession, verifyPraWamSession } from "@/lib/pra-wam/session-token";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isSchemaMissingError } from "../postgrest";
import { createPrivilegedClient, createPublicClient } from "../supabase/admin";

/*
 * Who is signed in to Pra WAM. The cookie only names a person; every request checks again that
 * the account is still active and the session version still matches, so switching an account off
 * or resetting its password takes effect at once.
 */

export const PRA_WAM_MIGRATION = "202611040001_pra_wam_appraisal.sql";
export const notMigrated = (error: { code?: string; message?: string }) => isSchemaMissingError(error, /pw_/);
export const waitingForMigration = () => new ServiceError(503, `Pra WAM menunggu migrasi ${PRA_WAM_MIGRATION}.`);

/** `photo`: the app address of the profile photo, or null (initials are shown). */
export type Member = { id: string; name: string; nickname: string; department: string; position: string; mustChangePassword: boolean; roles: PraWamRole[]; photo: string | null;
  /** Status kerja from Data karyawan (13 Nov 2026): karyawan, dw or intern; interns do not book rooms. */
  category?: EmployeeCategory };

/** A person's roles; none before migration 202611040002, so everyone is simply a peserta then. */
async function rolesOfUncached(employeeId: string): Promise<PraWamRole[]> {
  const { data, error } = await createPrivilegedClient().from("pw_roles").select("role").eq("employee_id", employeeId);
  if (error) { if (notMigrated(error)) return []; databaseError(error); }
  return rolesFrom(data ?? []);
}
const rolesFrom = (rows: { role: string }[]): PraWamRole[] => praWamRoles.filter(role => rows.some(row => row.role === role));
/** Read once per request, however many parts of the page ask. */
export const rolesOf = cache(rolesOfUncached);

const notReady = () => new ServiceError(503, "Login Pra WAM belum disiapkan. Isi WAM_SESSION_SECRET (acak, minimal 32 karakter) pada server.");

async function currentMemberUncached(): Promise<Member | null> {
  const secret = praWamSecret();
  const session = verifyPraWamSession(secret, (await cookies()).get(PRA_WAM_COOKIE)?.value);
  if (!session) return null;
  const columns = "session_version,active,must_change_password,employees(id,full_name,nickname,department,position,active,category)";
  const account = (select: string) => createPrivilegedClient().from("pw_accounts").select(select).eq("employee_id", session.employeeId).maybeSingle();
  // The roles come along in the same answer (every page, API and prefetch asks this: one request less each time).
  let { data: found, error } = await account(`${columns.slice(0, -1)},pw_roles(role)),photo_key,photo_updated_at`);
  if (error && (notMigrated(error) || photoColumnMissing(error))) ({ data: found, error } = await account(`${columns},photo_key,photo_updated_at`));
  // Before migration 202611040010 there are no photo columns: read the rest, and show initials.
  if (error && photoColumnMissing(error)) ({ data: found, error } = await account(columns));
  if (error) { if (notMigrated(error)) return null; databaseError(error); }
  const data = found as unknown as { session_version: number; active: boolean; must_change_password: boolean; photo_key?: string | null; photo_updated_at?: string | null; employees: unknown } | null;
  const person = data?.employees as { id: string; full_name: string; nickname: string; department: string; position: string; active: boolean; category?: string; pw_roles?: { role: string }[] | null } | null;
  if (!data || !person || !data.active || !person.active || data.session_version !== session.version) return null;
  return {
    id: person.id, name: person.full_name, nickname: person.nickname, department: person.department, position: person.position, mustChangePassword: data.must_change_password, roles: person.pw_roles ? rolesFrom(person.pw_roles) : await rolesOf(person.id),
    category: asCategory(person.category),
    photo: photoPath({ id: person.id, photoKey: data.photo_key ?? null, photoUpdatedAt: data.photo_updated_at ?? null }),
  };
}
/** Read once per request, however many parts of the page ask. */
export const currentMember = cache(currentMemberUncached);

/** For pages: the signed-in person, or a trip to the sign-in page that comes back here. */
export async function requireMemberPage(here: string): Promise<Member> {
  const member = await currentMember();
  if (!member) redirect(praWamPath.login(here));
  return member;
}

export async function requireApiMember(): Promise<Member> {
  if (!praWamSecret()) throw notReady();
  const member = await currentMember();
  if (!member) throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan.");
  return member;
}

/**
 * Checks the email and password with Supabase Auth, then signs the person in on this device.
 * One message for every failure, so the form does not tell which emails have an account.
 */
/**
 * The "buat password baru" screen after signing in shows once per first password: at the very
 * first sign-in, and once after the admin resets it (that reset stamps password_changed_at). Later
 * sign-ins go straight in; Pengaturan still offers the change and Profil still reminds.
 */
export function asksNewPassword(account: { must_change_password: boolean; last_login_at: string | null; password_changed_at: string | null }): boolean {
  if (!account.must_change_password) return false;
  if (!account.last_login_at) return true;
  return !!account.password_changed_at && Date.parse(account.last_login_at) < Date.parse(account.password_changed_at);
}

/**
 * The address Supabase Auth knows for an email typed at sign-in (10 Nov 2026). Data karyawan's
 * email is the one people know and the one admins and super admins change (one database); when the
 * person's login account still holds an older address, sign-in goes by Data karyawan's, and
 * `follow` names the account to bring in step once the password is right. An email Data karyawan
 * does not know (or knows twice) is used as typed.
 */
export async function signInAddress(typed: string): Promise<{ address: string; follow: string | null }> {
  const asTyped = { address: typed, follow: null };
  if (!typed || /[*,()]/.test(typed)) return asTyped;
  const client = createPrivilegedClient();
  const { data: people, error } = await client.from("employees").select("id").ilike("email", escapeLike(typed)).limit(2);
  if (error || people?.length !== 1) return asTyped;
  const { data: account } = await client.from("pw_accounts").select("auth_user_id").eq("employee_id", people[0].id).maybeSingle();
  if (!account?.auth_user_id) return asTyped;
  const { data: user } = await client.auth.admin.getUserById(account.auth_user_id);
  const current = user?.user?.email?.trim().toLowerCase();
  if (!current || current === typed) return asTyped;
  return { address: current, follow: account.auth_user_id };
}

/** The sign-in address of a login name (13 Nov 2026): its account's Auth email; null when no account has it. */
export async function loginNameAddress(typed: string): Promise<string | null> {
  const client = createPrivilegedClient();
  const findByName = async (name: string) => {
    const { data, error } = await client.from("pw_accounts").select("auth_user_id").eq("login_name", name).maybeSingle();
    if (error || !data?.auth_user_id) return null;
    const { data: user } = await client.auth.admin.getUserById(data.auth_user_id);
    return user?.user?.email?.toLowerCase() ?? null;
  };
  const exact = normalizeLoginName(typed);
  if (LOGIN_NAME.test(exact)) {
    const found = await findByName(exact);
    if (found) return found;
  }
  // Fallback when someone types spaces, capitals, or punctuation (e.g. "M. Rizky" -> "mrizky").
  const slug = /[a-z0-9]/i.test(typed) ? loginSlug(typed, typed) : "";
  if (slug && slug !== exact && LOGIN_NAME.test(slug)) return findByName(slug);
  return null;
}

const tooManySignIns = (error: Error | { status?: number; code?: string }) => ("status" in error && error.status === 429) || ("code" in error && error.code === "over_request_rate_limit");
const crowded = () => new ServiceError(429, "Terlalu banyak yang masuk bersamaan. Tunggu sekitar satu menit lalu coba lagi.");
/** The longest wait before each new try, in milliseconds. */
const SIGN_IN_WAITS = [2_000, 4_000];

/**
 * Asks Supabase Auth whether the password is right. Supabase limits sign-ins per address, and every sign-in here
 * comes from the server's, so a room signing in together can reach the limit. Only then it waits a moment and tries
 * again (twice at most); the random part keeps the waiting people from coming back all at once.
 */
async function checkPassword(email: string, password: string) {
  const ask = () => createPublicClient().auth.signInWithPassword({ email, password });
  let answer = await ask();
  for (const wait of SIGN_IN_WAITS) {
    if (!answer.error || !tooManySignIns(answer.error)) break;
    await new Promise(resolve => setTimeout(resolve, wait * (0.5 + Math.random() / 2)));
    answer = await ask();
  }
  return answer;
}

export async function signIn(email: string, password: string): Promise<{ mustChangePassword: boolean; askNewPassword: boolean }> {
  const secret = praWamSecret();
  if (!secret) throw notReady();
  const wrong = new ServiceError(401, "Email/nama panggilan atau password tidak cocok. Periksa lalu coba lagi.");
  const typed = email.trim().toLowerCase();
  // A nama panggilan (no @) is the sign-in of its account; an email as before.
  const byName = isEmailLike(typed) ? null : await loginNameAddress(typed).catch(() => null);
  if (!isEmailLike(typed) && !byName) throw wrong;
  const { address, follow } = byName ? { address: byName, follow: null } : await signInAddress(typed).catch(() => ({ address: typed, follow: null }));
  const { data: auth, error: authError } = await checkPassword(address, password);
  // Still over the limit after waiting: say so, never "wrong password" (4 Des 2026).
  if (authError && tooManySignIns(authError)) throw crowded();
  if (authError && (authError.name === "AuthRetryableFetchError" || (authError.status ?? 0) >= 500)) throw new ServiceError(503, "Layanan masuk sedang sibuk. Coba lagi sebentar.");
  if (authError || !auth.user) throw wrong;
  const client = createPrivilegedClient();
  // The login account takes Data karyawan's email, so the two agree again (best effort; sign-in goes on).
  if (follow && follow === auth.user.id) await client.auth.admin.updateUserById(follow, { email: typed, email_confirm: true }).catch(() => null);
  const { data, error } = await client.from("pw_accounts").select("employee_id,session_version,active,must_change_password,last_login_at,password_changed_at,employees(active)").eq("auth_user_id", auth.user.id).maybeSingle();
  if (error) { if (notMigrated(error)) throw waitingForMigration(); databaseError(error); }
  const person = (data?.employees as unknown as { active?: boolean } | null);
  if (!data || !data.active || person?.active === false) throw wrong;
  await client.from("pw_accounts").update({ last_login_at: new Date().toISOString() }).eq("employee_id", data.employee_id);
  await issueSession(secret, data.employee_id, data.session_version);
  return { mustChangePassword: data.must_change_password, askNewPassword: asksNewPassword(data) };
}

async function issueSession(secret: string, employeeId: string, version: number) {
  (await cookies()).set(PRA_WAM_COOKIE, signPraWamSession(secret, { employeeId, version }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: PRA_WAM_SESSION_TTL_SECONDS,
  });
}

/**
 * A new password signs every other device out, so WG Coffee's notifications stop on all of
 * the person's devices too (Coffee audit F5-07); the device in hand turns them on again by itself
 * when Coffee is opened. The table may not exist yet, and this never stops the password change.
 */
async function dropPushDevices(client: ReturnType<typeof createPrivilegedClient>, employeeId: string): Promise<void> {
  try { await client.from("coffee_push_subscriptions").delete().eq("employee_id", employeeId); } catch { /* Coffee's push is not set up here */ }
  try { await client.from("pw_push_subscriptions").delete().eq("employee_id", employeeId); } catch { /* WAM's push is not set up here */ }
}

/**
 * Changes the person's own password after checking the current one. Other devices are signed
 * out (the session version goes up); this one gets a fresh cookie and stays signed in.
 */
export async function changePassword(member: Member, current: string, next: string): Promise<void> {
  const secret = praWamSecret();
  if (!secret) throw notReady();
  if (next === process.env.WAM_DEFAULT_PASSWORD) throw new ServiceError(422, "Password baru harus berbeda dari password awal.", { next: ["Password baru harus berbeda dari password awal."] });
  const client = createPrivilegedClient();
  const { data: account, error } = await client.from("pw_accounts").select("auth_user_id,session_version").eq("employee_id", member.id).maybeSingle();
  if (error) { if (notMigrated(error)) throw waitingForMigration(); databaseError(error); }
  if (!account) throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan.");
  const { data: user } = await client.auth.admin.getUserById(account.auth_user_id);
  const email = user?.user?.email;
  const { error: checkError } = email ? await checkPassword(email, current) : { error: new Error("no email") };
  if (checkError && tooManySignIns(checkError)) throw crowded();
  if (checkError) throw new ServiceError(422, "Password saat ini tidak cocok.", { current: ["Password saat ini tidak cocok."] });
  const { error: updateError } = await client.auth.admin.updateUserById(account.auth_user_id, { password: next });
  if (updateError) throw new ServiceError(503, "Password belum dapat diganti. Coba lagi sebentar.");
  const version = account.session_version + 1;
  const { error: saveError } = await client.from("pw_accounts").update({ must_change_password: false, password_changed_at: new Date().toISOString(), session_version: version }).eq("employee_id", member.id);
  if (saveError) databaseError(saveError);
  await dropPushDevices(client, member.id);
  await issueSession(secret, member.id, version);
}

/**
 * Sends a link to set a new password to the person's own email (Supabase Auth, with the SMTP set
 * in Supabase). The answer is the same whether or not the email has an account.
 */
export async function requestPasswordReset(email: string, origin: string): Promise<void> {
  const { error } = await createPublicClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${origin.replace(/\/$/, "")}${praWamPath.resetPassword}` });
  if (error && /rate|limit|security purposes/i.test(error.message)) throw new ServiceError(429, "Terlalu sering meminta tautan. Tunggu beberapa menit lalu coba lagi.");
}

/**
 * Finishes "Lupa password": the access token from the emailed link proves the person, the new
 * password is saved, every other device is signed out and this one is signed in.
 */
export async function completePasswordReset(accessToken: string, next: string): Promise<void> {
  const secret = praWamSecret();
  if (!secret) throw notReady();
  const expired = new ServiceError(401, "Tautan sudah tidak berlaku. Minta tautan baru dari halaman Lupa password.");
  if (next === process.env.WAM_DEFAULT_PASSWORD) throw new ServiceError(422, "Password baru harus berbeda dari password awal.", { next: ["Password baru harus berbeda dari password awal."] });
  const client = createPrivilegedClient();
  const { data: user, error: userError } = await client.auth.getUser(accessToken);
  if (userError || !user.user) throw expired;
  const { data: account, error } = await client.from("pw_accounts").select("employee_id,session_version,active,employees(active)").eq("auth_user_id", user.user.id).maybeSingle();
  if (error) { if (notMigrated(error)) throw waitingForMigration(); databaseError(error); }
  const person = (account?.employees as unknown as { active?: boolean } | null);
  if (!account || !account.active || person?.active === false) throw expired;
  const { error: updateError } = await client.auth.admin.updateUserById(user.user.id, { password: next });
  if (updateError) throw new ServiceError(503, "Password belum dapat diganti. Coba lagi sebentar.");
  const version = account.session_version + 1;
  const { error: saveError } = await client.from("pw_accounts").update({ must_change_password: false, password_changed_at: new Date().toISOString(), session_version: version }).eq("employee_id", account.employee_id);
  if (saveError) databaseError(saveError);
  await dropPushDevices(client, account.employee_id);
  await issueSession(secret, account.employee_id, version);
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.delete(PRA_WAM_COOKIE);
  jar.delete("wk_hr");
  const adminSession = readSession(adminAuthConfig(), jar.get(SESSION_COOKIE)?.value);
  if (adminSession && adminSession.kind !== "super") jar.delete(SESSION_COOKIE);
}
