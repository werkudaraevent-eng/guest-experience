import { afterEach, beforeEach, expect, it, vi } from "vitest";

/*
 * Many people signing in at once reach Supabase Auth's limit (all sign-ins come from the server's address): the server
 * waits and tries again, twice at most, and never calls it a wrong password. Made-up person, fake Auth.
 */
const auth = vi.hoisted(() => ({ answers: [] as ("penuh" | "salah" | "benar")[], asked: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => undefined, get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));
vi.mock("../supabase/admin", () => {
  const account = { employee_id: "rina", auth_user_id: "auth-rina", session_version: 1, active: true, must_change_password: false, last_login_at: "2026-12-01T00:00:00Z", password_changed_at: null, employees: { active: true } };
  const from = () => {
    const builder = {
      select: () => builder, update: () => builder, delete: () => builder, ilike: () => builder, eq: () => builder,
      limit: async () => ({ data: [], error: null }), maybeSingle: async () => ({ data: account, error: null }),
      then: (resolve: (value: { data: null; error: null }) => unknown) => Promise.resolve({ data: null, error: null }).then(resolve),
    };
    return builder;
  };
  const signInWithPassword = async () => {
    const answer = auth.answers[Math.min(auth.asked++, auth.answers.length - 1)];
    if (answer === "benar") return { data: { user: { id: "auth-rina" } }, error: null };
    return { data: { user: null }, error: answer === "penuh" ? { status: 429, code: "over_request_rate_limit", name: "AuthApiError" } : { status: 400, code: "invalid_credentials", name: "AuthApiError" } };
  };
  return {
    createPublicClient: () => ({ auth: { signInWithPassword } }),
    createPrivilegedClient: () => ({ from, auth: { admin: { getUserById: async () => ({ data: { user: { email: "rina@contoh.test" } } }), updateUserById: async () => ({ error: null }) } } }),
  };
});

const { signIn, changePassword } = await import("./session");
/** Runs it with the waits skipped. */
const settle = async <T,>(work: Promise<T>) => { const result = work.then(value => ({ value }), error => ({ error })); await vi.runAllTimersAsync(); return result as Promise<{ value?: T; error?: { status: number; message: string } }>; };

beforeEach(() => { vi.useFakeTimers(); vi.stubEnv("WAM_SESSION_SECRET", "y".repeat(40)); auth.asked = 0; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it("waits and signs in when the limit has room again", async () => {
  auth.answers = ["penuh", "penuh", "benar"];
  expect((await settle(signIn("rina@contoh.test", "rahasia"))).value).toEqual({ mustChangePassword: false, askNewPassword: false });
  expect(auth.asked).toBe(3);
});

it("gives up after two more tries and says it is crowded", async () => {
  auth.answers = ["penuh"];
  expect((await settle(signIn("rina@contoh.test", "rahasia"))).error?.status).toBe(429);
  expect(auth.asked).toBe(3);
});

it("asks once for a wrong password", async () => {
  auth.answers = ["salah"];
  expect((await settle(signIn("rina@contoh.test", "keliru"))).error?.status).toBe(401);
  expect(auth.asked).toBe(1);
});

it("does not call a crowded moment a wrong current password when the password is changed", async () => {
  auth.answers = ["penuh"];
  expect((await settle(changePassword({ id: "rina" } as never, "lama-12345", "baru-12345"))).error?.status).toBe(429);
});
