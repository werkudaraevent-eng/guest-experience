import { z } from "zod";
import { ALBUM_SLUG } from "@/lib/up/album";

/*
 * Kelompok di sesi (10 Dec 2026, Christmas CSR & Celebration of 11 Dec): no wheel. The panitia types the groups in Admin Pra WAM →
 * Christmas Tree Lighting → Kelompok sesi (name, jobdesk, dresscode, members), picks the sessions and presses Umumkan; every
 * participant then sees their own group in that session's detail, with the dresscode and the Wishing Corner button.
 * Kept in pw_settings ("kelompok_sesi"), so no migration.
 */
export const SESSION_GROUPS_KEY = "kelompok_sesi";
export const SESSION_GROUPS_MOST = 40;
export const GROUP_MEMBERS_MOST = 300;

export type SessionGroup = { id: string; name: string; jobdesk: string; dresscode: string; memberIds: string[] };
export type SessionGroups = { sessionIds: string[]; announced: boolean; dresscode: string; album: string; groups: SessionGroup[] };
export const EMPTY_SESSION_GROUPS: SessionGroups = { sessionIds: [], announced: false, dresscode: "", album: "ctl", groups: [] };

const text = (most: number, label: string) => z.string().max(most, `${label} paling panjang ${most} karakter.`).transform(value => value.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
export const sessionGroupSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().trim().min(1, "Isi nama kelompok.").max(60, "Nama kelompok paling panjang 60 karakter."),
  jobdesk: text(1000, "Jobdesk").default(""),
  dresscode: text(400, "Dresscode kelompok").default(""),
  memberIds: z.array(z.string().min(1).max(64)).max(GROUP_MEMBERS_MOST, `Paling banyak ${GROUP_MEMBERS_MOST} orang per kelompok.`).default([]),
});
export const sessionGroupsSchema = z.object({
  sessionIds: z.array(z.uuid()).max(20, "Paling banyak 20 sesi."),
  announced: z.boolean(),
  dresscode: text(400, "Dresscode").default(""),
  album: z.string().trim().refine(value => value === "" || ALBUM_SLUG.test(value), "Alamat album: huruf kecil, angka, dan tanda minus, mis. ctl.").default(""),
  groups: z.array(sessionGroupSchema).max(SESSION_GROUPS_MOST, `Paling banyak ${SESSION_GROUPS_MOST} kelompok.`),
}).superRefine((value, context) => {
  const seen = new Map<string, { id: string; name: string }>();
  for (const group of value.groups) for (const id of group.memberIds) {
    const other = seen.get(id);
    if (other && other.id !== group.id) { context.addIssue({ code: "custom", message: `Ada orang yang masuk dua kelompok (${other.name} dan ${group.name}).` }); return; }
    seen.set(id, { id: group.id, name: group.name });
  }
});

/** What is stored, read back safely. */
export function asSessionGroups(value: unknown): SessionGroups {
  if (value === null || typeof value !== "object") return EMPTY_SESSION_GROUPS;
  const parsed = sessionGroupsSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  const raw = (value ?? {}) as Partial<Record<keyof SessionGroups, unknown>>;
  const groups = Array.isArray(raw.groups) ? raw.groups.flatMap(group => { const one = sessionGroupSchema.safeParse(group); return one.success ? [one.data] : []; }).slice(0, SESSION_GROUPS_MOST) : [];
  return {
    sessionIds: Array.isArray(raw.sessionIds) ? raw.sessionIds.filter((id): id is string => typeof id === "string" && z.uuid().safeParse(id).success).slice(0, 20) : [],
    announced: raw.announced === true,
    dresscode: typeof raw.dresscode === "string" ? raw.dresscode.slice(0, 400) : "",
    album: typeof raw.album === "string" && ALBUM_SLUG.test(raw.album) ? raw.album : "",
    groups,
  };
}

export function groupId(taken: readonly string[]): string {
  for (let n = taken.length + 1; ; n += 1) { const id = `kelompok-${n}`; if (!taken.includes(id)) return id; }
}

/** Names pasted one per line (from Excel: the cell of each row that is someone's name), matched by full name, ignoring case, accents and numbering. */
export function matchNames(pasted: string, people: readonly { id: string; name: string }[]): { ids: string[]; missing: string[] } {
  const key = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const byName = new Map<string, string[]>();
  for (const person of people) { const k = key(person.name); const ids = byName.get(k) ?? []; if (!ids.includes(person.id)) byName.set(k, [...ids, person.id]); }
  const ids: string[] = [], missing: string[] = [];
  for (const row of pasted.split(/\r?\n/)) {
    const cells = row.split("\t").map(part => part.replace(/^\s*\d+[.)]?\s*/, "").trim()).filter(Boolean);
    if (!cells.length) continue;
    const found = cells.map(cell => byName.get(key(cell))).find(match => match?.length === 1);
    if (found) { if (!ids.includes(found[0])) ids.push(found[0]); }
    else missing.push(cells.join(" "));
  }
  return { ids, missing };
}

/** What one participant sees in the session. */
export type MyGroup = {
  announced: boolean;
  dresscode: string;
  album: string;
  group: { name: string; jobdesk: string; dresscode: string; members: { name: string; photo: string | null; me: boolean }[] } | null;
};
