import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest, spyWarn, type Query } from "./fake-db.test-helper";

/*
 * Fondasi's shared server readers against the stand-in database: the one list of the event's
 * people (R5), the inbox newest first and the pins read on their own (S8), the tone of a pinned
 * announcement, readers cached per request (R14), and the plain "menunggu pembaruan sistem" (R13).
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("../pra-wam/events", () => ({ listEvents: async () => ({ events: [{ id: "ev-wam", kind: "wam", startDate: "2027-01-04", endDate: "2027-01-07" }], migrated: true }) }));
vi.mock("../pra-wam/push", () => ({
  schedulePush: vi.fn(async () => undefined),
  sendPush: vi.fn(async (ids: string[]) => ({ sent: 2, failed: 1, removed: 1, phones: 3, people: 2, withoutPhone: ids.slice(2), skipped: 0, ready: true })),
}));
let named: { id: string; name: string; fullName: string; department: string; active: boolean }[] = [];
vi.mock("../pra-wam/appraisal", () => ({ listPeople: async () => named }));
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "x");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ME = id(1);
let accounts: string[] = [];
let roles: { employee_id: string; role: string }[] = [];
/** Panitia WAM (pw_event_staff of the WAM event; 20 Nov 2026): apart from Pra WAM's roles. */
let staff: string[] = [];
let mode = "semua";
let testers: string[] = [];
/** Games in practice (mw_latihan). */
let practices: { game: string; started_at: string; ends_at: string }[] = [];
/** Main WAM shown in Journey (admin_settings.main_wam_shown); hidden is the other half of the tests. */
let shown = true;

function answer(q: Query) {
  switch (q.table) {
    case "pw_accounts": {
      const [from, to] = callsOf(q, "range")[0] as [number, number];
      return { data: accounts.slice(from, to + 1).map(employee_id => ({ employee_id })) };
    }
    case "pw_roles": {
      const role = callsOf(q, "eq").find(call => call[0] === "role")?.[1];
      return { data: role ? roles.filter(row => row.role === role) : roles };
    }
    case "pw_event_staff": return { data: staff.map(employee_id => ({ employee_id, seksi: "Acara" })) };
    case "mw_settings": return { data: [{ mode, modules: {} }] };
    case "mw_testers": return { data: testers.map(employee_id => ({ employee_id })) };
    case "mw_latihan": return { data: practices };
    case "admin_settings": return { data: [{ main_wam_shown: shown }] };
    default: return { data: [] };
  }
}

const people = await import("./people");
const notes = await import("./notes");
const push = await import("../pra-wam/push");
const read = await import("./read");
const errors = await import("./errors");

beforeEach(() => {
  newRequest();
  fake.answer = answer;
  accounts = [ME, id(2), id(3), id(4), id(5)];
  // id(2) and id(3) are Pra WAM's panitia and admin; ME is on Panitia WAM.
  roles = [{ employee_id: id(4), role: "bod" }, { employee_id: id(2), role: "panitia" }, { employee_id: id(3), role: "admin" }];
  staff = [ME];
  mode = "semua";
  testers = [];
  practices = [];
  shown = true;
});

describe("mainWamAttendees: the event's people (R5)", () => {
  it("is every active WAM account except BOD", async () => {
    expect(await people.mainWamAttendees()).toEqual([ME, id(2), id(3), id(5)]);
    const query = fake.queries.find(q => q.table === "pw_accounts")!;
    // Active account and an active Data karyawan row.
    expect(callsOf(query, "eq")).toEqual([["active", true], ["employees.active", true]]);
  });

  it("is read once per request, however many counts ask (absen, Kehadiran, Detail sesi)", async () => {
    await Promise.all([people.mainWamAttendees(), people.mainWamAttendees(), people.mainWamEventPeople()]);
    expect(fake.queries.filter(q => q.table === "pw_accounts").length).toBe(1);
    expect(fake.queries.filter(q => q.table === "pw_roles").length).toBe(1);
    expect(fake.queries.filter(q => q.table === "pw_event_staff").length).toBe(1);
    // The accounts, BOD and Panitia WAM side by side: one round.
    expect(fake.deepest).toBe(1);
  });

  it("reads past 1000 accounts", async () => {
    accounts = Array.from({ length: 1203 }, (_, n) => id(n + 10));
    expect((await people.mainWamAttendees()).length).toBe(1203);
    expect(fake.queries.filter(q => q.table === "pw_accounts").length).toBe(2);
  });

  it("a database failure is not an empty event", async () => {
    fake.answer = q => (q.table === "pw_roles" ? { error: { code: "XX000", message: "down" } } : answer(q));
    await expect(people.mainWamAttendees()).rejects.toThrow();
  });

  it("mainWamAudience uses the same list: everyone in mode semua, the penguji otherwise (listed and Panitia WAM, not Pra WAM's committee or admins)", async () => {
    expect(await notes.mainWamAudience()).toEqual([ME, id(2), id(3), id(4), id(5)]);
    newRequest();
    mode = "uji";
    testers = [id(5)];
    expect(await notes.mainWamAudience()).toEqual([ME, id(5)]);
  });

  it("Panitia WAM is the committee: BOD from the role, panitia from pw_event_staff of the WAM event", async () => {
    const event = await people.mainWamEventPeople();
    expect([...event.panitia]).toEqual([ME]);
    expect([...event.bod]).toEqual([id(4)]);
    const query = fake.queries.find(q => q.table === "pw_event_staff")!;
    expect(callsOf(query, "eq")).toEqual([["pw_events.kind", "wam"]]);
    expect(callsOf(fake.queries.find(q => q.table === "pw_roles")!, "eq")).toEqual([["role", "bod"]]);
  });

  it("before migration 202611200603: no Panitia WAM (only the listed penguji), never an error", async () => {
    fake.answer = q => (q.table === "pw_event_staff" ? { error: { code: "PGRST205", message: "Could not find the table 'public.pw_event_staff' in the schema cache" } } : answer(q));
    mode = "uji";
    testers = [id(5)];
    expect([...(await people.mainWamEventPeople()).panitia]).toEqual([]);
    expect(await notes.mainWamAudience()).toEqual([id(5)]);
  });
});

type Row = { id: string; title: string; body?: string; created_at: string; read_at?: string | null; note?: { kind: string; link?: string; pinned_until?: string | null; tone?: string | null } | null };
const announcement = (row: Row) => ({
  id: row.id, title: row.title, body: row.body ?? "", created_at: row.created_at,
  pw_notification_receipts: [{ read_at: row.read_at ?? null }],
  mw_notes: row.note ? { kind: row.note.kind, link: row.note.link ?? "", pinned_until: row.note.pinned_until ?? null, tone: row.note.tone ?? null } : null,
});

/** The unread count is a head-only select; the list is the other read of pw_announcements. */
const isCount = (q: { calls: unknown }) => !!(callsOf(q as never, "select")[0]?.[1] as { head?: boolean } | undefined)?.head;

describe("the inbox: WAM 2026's own notes only, newest first (S8, owner 25 Dec 2026)", () => {
  it("reads only announcements with mw_notes (never Pra WAM's), by time, newest 100; the unread count apart and just as narrow", async () => {
    fake.answer = q => (q.table === "pw_announcements"
      ? isCount(q) ? { data: [], count: 7 } : { data: [announcement({ id: id(91), title: "Jadwal berubah", created_at: "2027-01-05T03:20:00Z", note: { kind: "jadwal" } })] }
      : answer(q));
    const inbox = await notes.myMainWamNotifications(ME);
    const reads = fake.queries.filter(q => q.table === "pw_announcements");
    const list = reads.find(q => !isCount(q))!, count = reads.find(isCount)!;
    // Inner joins: a Pra WAM announcement (no mw_notes row) is in neither the list nor the bell.
    for (const query of [list, count]) {
      expect(callsOf(query, "select")[0][0]).toContain("pw_notification_receipts!inner(read_at)");
      expect(callsOf(query, "select")[0][0]).toContain("mw_notes!inner(");
      expect(callsOf(query, "eq")).toContainEqual(["pw_notification_receipts.employee_id", ME]);
    }
    expect(callsOf(count, "is")).toEqual([["pw_notification_receipts.read_at", null]]);
    expect(callsOf(list, "order")[0]).toEqual(["created_at", { ascending: false }]);
    expect(callsOf(list, "limit")).toEqual([[100]]);
    // No cut of receipts in no order any more (the bug: .limit(1000) then .slice(0, 300)).
    expect(callsOf(list, "in")).toEqual([]);
    expect(inbox).toMatchObject({ unread: 7, migrated: true, items: [{ kind: "jadwal", tone: "warning" }] });
    // The list and the count side by side.
    expect(fake.deepest).toBe(1);
  });

  it("before Main WAM's migration: empty and said so, never Pra WAM's notes; the bell is 0", async () => {
    fake.answer = () => ({ error: { code: "PGRST200", message: "Could not find a relationship between 'pw_announcements' and 'mw_notes' in the schema cache" } });
    expect(await notes.myMainWamNotifications(ME)).toEqual({ items: [], unread: 0, migrated: false });
    expect(await notes.mainWamUnread(ME)).toBe(0);
  });

  it("marking all read touches only WAM 2026's unread notes: Pra WAM's bell keeps its own", async () => {
    const updates: { in: unknown[][]; eq: unknown[][] }[] = [];
    fake.answer = q => {
      if (callsOf(q, "update").length) { updates.push({ in: callsOf(q, "in"), eq: callsOf(q, "eq") }); return { data: [] }; }
      return q.table === "pw_announcements" ? { data: [{ id: id(91) }, { id: id(92) }] } : answer(q);
    };
    await notes.markMainWamRead(ME);
    expect(callsOf(fake.queries.find(q => q.table === "pw_announcements")!, "select")[0][0]).toContain("mw_notes!inner(");
    expect(updates).toEqual([{ eq: [["employee_id", ME]], in: [["announcement_id", [id(91), id(92)]]] }]);
  });

  it("marking all read with nothing unread writes nothing", async () => {
    fake.answer = q => (q.table === "pw_announcements" ? { data: [] } : answer(q));
    await notes.markMainWamRead(ME);
    expect(fake.queries.some(q => callsOf(q, "update").length)).toBe(false);
  });
});

describe("pinnedForMe: pengumuman penting with a tone", () => {
  const now = new Date("2027-01-04T05:05:00+07:00");

  it("reads the pins on their own (never pushed out by a long inbox), still pinned now, newest first", async () => {
    fake.answer = q => (q.table === "pw_announcements" ? {
      data: [
        announcement({ id: id(81), title: "Jam kumpul berubah", body: "Kumpul 05.30, tadinya 05.45.", created_at: "2027-01-03T21:50:00Z", note: { kind: "pengumuman", pinned_until: "2027-01-04T00:00:00Z" } }),
        announcement({ id: id(82), title: "Team building mulai 15.00 di Lawn", created_at: "2027-01-03T20:00:00Z", note: { kind: "pengumuman", pinned_until: "2027-01-04T08:00:00Z" } }),
        announcement({ id: id(83), title: "Bawa jaket", created_at: "2027-01-03T19:00:00Z", note: { kind: "pengumuman", pinned_until: "2027-01-04T08:00:00Z", tone: "warning" } }),
        // Expired between the query and now: left out.
        announcement({ id: id(84), title: "Lama", created_at: "2027-01-03T18:00:00Z", note: { kind: "pengumuman", pinned_until: "2027-01-03T22:00:00Z" } }),
      ],
    } : answer(q));
    const pinned = await notes.pinnedForMe(ME, now);
    expect(pinned.map(note => [note.title, note.tone])).toEqual([
      ["Jam kumpul berubah", "warning"],
      ["Team building mulai 15.00 di Lawn", "info"],
      ["Bawa jaket", "warning"],
    ]);
    const query = fake.queries.find(q => q.table === "pw_announcements")!;
    expect(callsOf(query, "select")[0][0]).toContain("mw_notes!inner(kind,link,pinned_until,tone)");
    expect(callsOf(query, "eq")).toEqual([["pw_notification_receipts.employee_id", ME], ["mw_notes.kind", "pengumuman"]]);
    expect(callsOf(query, "gt")).toEqual([["mw_notes.pinned_until", now.toISOString()]]);
    expect(callsOf(query, "order")[0]).toEqual(["created_at", { ascending: false }]);
    // Only this query: the inbox is not read for Beranda's banner.
    expect(fake.queries.map(q => q.table)).toEqual(["pw_announcements"]);
  });

  it("fails soft: no banner", async () => {
    fake.answer = () => ({ error: { code: "XX000", message: "down" } });
    expect(await notes.pinnedForMe(ME, now)).toEqual([]);
  });
});

describe("a note's tone is kept", () => {
  it("sendMainWamNote writes the chosen tone (none = the app decides)", async () => {
    const inserts: unknown[] = [];
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0]]);
      if (q.table === "pw_announcements") return { data: [{ id: id(70) }] };
      return answer(q);
    };
    await notes.sendMainWamNote({ kind: "pengumuman", title: "Bawa jaket", body: "Dingin.", to: { people: [ME], label: "Rani" }, by: id(2), tone: "warning" });
    expect(inserts).toContainEqual(["mw_notes", expect.objectContaining({ kind: "pengumuman", tone: "warning" })]);
  });
});

describe("while Main WAM is hidden from Journey (until the super admin shows it)", () => {
  it("its notes reach only the penguji (listed and Panitia WAM), whatever the mode: never Pra WAM's committee or admins by role", async () => {
    shown = false;
    testers = [id(5)];
    expect(await notes.mainWamAudience()).toEqual([ME, id(5)]);
    newRequest();
    mode = "uji";
    expect(await notes.mainWamAudience()).toEqual([ME, id(5)]);
    newRequest();
    shown = true;
    expect(await notes.mainWamAudience()).toEqual([ME, id(5)]);
  });

  it("a note to everyone (Kuis dimulai) goes to the penguji, labelled so, never as a committee announcement (Pra WAM's list, the office TV)", async () => {
    shown = false;
    testers = [id(5)];
    const inserts: [string, unknown][] = [];
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0]]);
      if (q.table === "pw_announcements") return { data: [{ id: id(71) }] };
      return answer(q);
    };
    const sent = await notes.sendMainWamNote({ kind: "kuis", title: "Kuis dimulai", body: "Kuis WAM: ketuk untuk ikut.", to: { audience: { type: "semua" } }, link: "/wam2026/kuis/x", by: null });
    expect(sent).toBe(2);
    expect(inserts).toContainEqual(["pw_announcements", expect.objectContaining({ kind: "sesi", audience_label: "Penguji WAM 2026" })]);
    expect(inserts).toContainEqual(["pw_notification_receipts", [{ announcement_id: id(71), employee_id: ME }, { announcement_id: id(71), employee_id: id(5) }]]);
  });

  it("shown again: everyone in mode semua, a committee announcement stays one", async () => {
    const inserts: [string, unknown][] = [];
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0]]);
      if (q.table === "pw_announcements") return { data: [{ id: id(72) }] };
      return answer(q);
    };
    expect(await notes.sendMainWamNote({ kind: "pengumuman", title: "Bawa jaket", body: "Dingin.", to: { audience: { type: "semua" } }, by: id(2) })).toBe(5);
    expect(inserts).toContainEqual(["pw_announcements", expect.objectContaining({ kind: "pengumuman", audience_label: "Semua peserta" })]);
  });
});

describe("the news of a game in practice (Latihan, 30 Dec 2026)", () => {
  const send = async (kind: "kuis" | "pengumuman", link: string) => {
    const inserts: [string, unknown][] = [];
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0]]);
      if (q.table === "pw_announcements") return { data: [{ id: id(75) }] };
      return answer(q);
    };
    await notes.sendMainWamNote({ kind, title: "Vote sudah dibuka", body: "Beri nilaimu.", to: { audience: { type: "semua" } }, link, by: null });
    const [receipts] = inserts.filter(([table]) => table === "pw_notification_receipts").map(([, rows]) => (rows as { employee_id: string }[]).map(row => row.employee_id));
    return { receipts, title: (inserts.find(([table]) => table === "pw_announcements")![1] as { title: string }).title };
  };

  it("reaches the penguji and Panitia WAM only, named Latihan, also when it is over but not wiped yet", async () => {
    testers = [id(5)];
    for (const ends_at of ["2099-01-01T00:00:00Z", "2020-01-01T00:00:00Z"]) {
      newRequest();
      practices = [{ game: "vote", started_at: "2020-01-01T00:00:00Z", ends_at }];
      expect(await send("kuis", "/wam2026/game/vote")).toEqual({ receipts: [ME, id(5)], title: "Latihan: Vote sudah dibuka" });
    }
  });

  it("leaves another game and what the panitia write themselves alone", async () => {
    testers = [id(5)];
    practices = [{ game: "vote", started_at: "2020-01-01T00:00:00Z", ends_at: "2099-01-01T00:00:00Z" }];
    expect(await send("kuis", "/wam2026/game/karaoke")).toEqual({ receipts: accounts, title: "Vote sudah dibuka" });
    expect(await send("pengumuman", "/wam2026/game/vote")).toEqual({ receipts: accounts, title: "Vote sudah dibuka" });
  });
});

describe("a note's link and the database's check (KONTRAK 45, audit jadwal berubah #1)", () => {
  it("writes the link in the form the original check accepts, and the push keeps the app's own address", async () => {
    const inserts: [string, Record<string, unknown>][] = [];
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0] as Record<string, unknown>]);
      if (q.table === "pw_announcements") return { data: [{ id: id(74) }] };
      return answer(q);
    };
    vi.mocked(push.schedulePush).mockClear();
    await notes.sendMainWamNote({ kind: "jadwal", title: "Jam berubah", body: "x", to: { people: [ME], label: "Rani" }, link: "/wam2026/agenda/s1", tag: "sesi-s1", by: null });
    expect(inserts.find(([table]) => table === "mw_notes")![1].link).toBe("/wam/acara/agenda/s1");
    expect(vi.mocked(push.schedulePush).mock.calls[0][1]).toMatchObject({ url: "/wam2026/agenda/s1" });
  });

  it("reads a link back as /wam2026 whichever form the row holds", async () => {
    fake.answer = q => (q.table === "pw_announcements"
      ? { data: [
        announcement({ id: id(93), title: "Lama", created_at: "2027-01-05T03:20:00Z", note: { kind: "jadwal", link: "/wam/acara/agenda/s1" } }),
        announcement({ id: id(94), title: "Baru", created_at: "2027-01-05T03:10:00Z", note: { kind: "jadwal", link: "/wam2026/agenda/s2" } }),
        announcement({ id: id(95), title: "Tanpa", created_at: "2027-01-05T03:00:00Z", note: { kind: "pengumuman" } }),
      ] }
      : q.table === "pw_notification_receipts" ? { data: [], count: 0 } : answer(q));
    const inbox = await notes.myMainWamNotifications(ME);
    expect(inbox.items.map(item => item.link)).toEqual(["/wam2026/agenda/s1", "/wam2026/agenda/s2", null]);
  });
});

describe("Sebut nama: {nama} is each recipient's own name (31 Dec 2026)", () => {
  // The names are shared for a few seconds between requests (shared-read.ts): a clock past that reads them again.
  beforeEach(() => {
    named = [{ id: ME, name: "Rani", fullName: "Rani Contoh", department: "CoE", active: true }];
    vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ["Date"] });
  });
  afterEach(() => { named = []; vi.setSystemTime(Date.now() + 60_000); vi.useRealTimers(); });

  it("goes to each phone with that person's name, and is stored with the slot", async () => {
    const stored: unknown[] = [];
    vi.mocked(push.schedulePush).mockClear();
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (q.table === "pw_announcements") { if (insert) stored.push(insert[0]); return { data: [{ id: id(74) }] }; }
      return answer(q);
    };
    await notes.sendMainWamNote({ kind: "pengumuman", title: "{nama}, kumpul di lobi", body: "Halo {nama}!", to: { audience: { type: "semua" } }, by: id(2) });
    expect(stored).toEqual([expect.objectContaining({ title: "{nama}, kumpul di lobi" })]);
    const { textFor } = vi.mocked(push.schedulePush).mock.calls[0][3]!;
    expect(textFor?.(ME)).toEqual({ title: "Rani, kumpul di lobi", body: "Halo Rani!" });
    // Nobody ever reads the slot itself.
    expect(textFor?.(id(5))).toEqual({ title: "Kumpul di lobi", body: "Halo!" });
  });

  it("reads with the person's name in the bell and on Beranda", async () => {
    fake.answer = q => (q.table === "pw_announcements"
      ? isCount(q) ? { data: [], count: 1 } : { data: [announcement({ id: id(75), title: "{nama}, kumpul di lobi", created_at: "2027-01-05T03:20:00Z", note: { kind: "pengumuman", pinned_until: "2027-01-06T03:20:00Z" } })] }
      : answer(q));
    expect((await notes.myMainWamNotifications(ME)).items[0].title).toBe("Rani, kumpul di lobi");
    expect((await notes.pinnedForMe(ME, new Date("2027-01-05T04:00:00Z")))[0].title).toBe("Rani, kumpul di lobi");
    expect((await notes.myMainWamNotifications(id(5))).items[0].title).toBe("Kumpul di lobi");
  });
});

describe("Pilih orang: an announcement to chosen people (KONTRAK 45)", () => {
  const inserts: [string, unknown][] = [];
  beforeEach(() => {
    inserts.length = 0;
    vi.mocked(push.schedulePush).mockClear();
    vi.mocked(push.sendPush).mockClear();
    fake.answer = q => {
      const insert = callsOf(q, "insert")[0];
      if (insert) inserts.push([q.table, insert[0]]);
      if (q.table === "pw_announcements") return { data: [{ id: id(73) }] };
      return answer(q);
    };
  });

  it("sends to exactly the chosen people, each once, and leaves out whoever Main WAM is not on for", async () => {
    const stranger = id(99);
    const sent = await notes.sendMainWamNoteDetailed({ kind: "pengumuman", title: "Kumpul", body: "", to: { audience: { type: "orang", ids: [id(3), id(4), id(3), stranger] } }, by: id(2) });
    expect(sent.count).toBe(2);
    expect(inserts).toContainEqual(["pw_notification_receipts", [{ announcement_id: id(73), employee_id: id(3) }, { announcement_id: id(73), employee_id: id(4) }]]);
    expect(inserts).toContainEqual(["pw_announcements", expect.objectContaining({ kind: "pengumuman", audience_label: "2 orang pilihan" })]);
    // The ids are not stored on the note, only how many.
    expect(inserts).toContainEqual(["mw_notes", expect.objectContaining({ audience: { type: "orang", count: 2 } })]);
  });

  it("says how many chosen people were left out, and refuses when nobody is left", async () => {
    const answerOf = await notes.sendMainWamNoteDetailed({ kind: "pengumuman", title: "Kumpul", body: "", to: { audience: { type: "orang", ids: [id(3), id(98), id(99)] } }, by: id(2), awaitPush: true });
    expect(answerOf.count).toBe(1);
    expect(answerOf.delivery?.dropped).toBe(2);
    await expect(notes.sendMainWamNote({ kind: "pengumuman", title: "Kumpul", body: "", to: { audience: { type: "orang", ids: [id(98)] } }, by: id(2) })).rejects.toMatchObject({ status: 422 });
  });

  it("waits for the phones when asked and says what reached them: phones, failed, and the people with none", async () => {
    const result = await notes.sendMainWamNoteDetailed({ kind: "pengumuman", title: "Kumpul", body: "", to: { audience: { type: "semua" } }, by: id(2), awaitPush: true });
    expect(push.schedulePush).not.toHaveBeenCalled();
    expect(vi.mocked(push.sendPush).mock.calls[0][3]).toBeInstanceOf(Date);
    expect(result.count).toBe(5);
    expect(result.delivery).toMatchObject({ sent: 2, failed: 1, removed: 1, people: 5, ready: true, withoutPhone: [id(3), id(4), id(5)] });
  });

  it("without keys on the server every recipient is bell only, and it says so", async () => {
    vi.mocked(push.sendPush).mockResolvedValueOnce({ sent: 0, failed: 0, removed: 0, phones: 0, people: 0, withoutPhone: [], skipped: 0, ready: false });
    const result = await notes.sendMainWamNoteDetailed({ kind: "pengumuman", title: "Kumpul", body: "", to: { audience: { type: "panitia" } }, by: id(2), awaitPush: true });
    expect(result.delivery).toMatchObject({ ready: false, withoutPhone: [ME] });
  });

  it("the push carries a tag, its kind and where a tap goes (the note's own sheet), and the kind's time to live", async () => {
    await notes.sendMainWamNote({ kind: "pengumuman", title: "Kumpul", body: "B", to: { audience: { type: "semua" } }, by: id(2) });
    expect(push.schedulePush).toHaveBeenCalledWith(expect.any(Array), { title: "Kumpul", body: "B", url: `/wam2026/notifikasi#kabar-${id(73)}`, tag: id(73), kind: "pengumuman" }, "pengumuman", { ttl: 86_400, urgency: "high" });
    vi.mocked(push.schedulePush).mockClear();
    await notes.sendMainWamNote({ kind: "jadwal", title: "Jam berubah", body: "B", to: { people: [ME], label: "x" }, link: "/wam2026/agenda/s1", tag: "sesi-s1", by: null });
    expect(push.schedulePush).toHaveBeenCalledWith([ME], { title: "Jam berubah", body: "B", url: "/wam2026/agenda/s1", tag: "sesi-s1", kind: "jadwal" }, "pengumuman", { ttl: 21_600, urgency: "high" });
  });

  it("a note may set its own time to live: a game open for an hour reaches a phone that gets signal back within it", async () => {
    await notes.sendMainWamNote({ kind: "kuis", title: "Game sudah dibuka", body: "B", to: { people: [ME], label: "x" }, tag: "game-1", by: null, pushTtl: 3600 });
    expect(vi.mocked(push.schedulePush).mock.calls[0][3]).toEqual({ ttl: 3600, urgency: "high" });
  });
});

describe("readers cached per request (R14)", () => {
  it("silentQuestions and awardCategories run once however often a request asks", async () => {
    await Promise.all([read.silentQuestions(), read.silentQuestions(), read.awardCategories(), read.awardCategories(), read.awardCategories(true)]);
    expect(fake.queries.filter(q => q.table === "mw_silent_questions").length).toBe(1);
    // Published only and all are two different reads.
    expect(fake.queries.filter(q => q.table === "mw_award_categories").length).toBe(2);
  });

  it("before the migration: empty and migrated false", async () => {
    fake.answer = () => ({ error: { code: "42P01", message: 'relation "mw_silent_questions" does not exist' } });
    expect(await read.silentQuestions()).toEqual({ data: [], migrated: false });
  });
});

describe("menunggu pembaruan sistem (R13)", () => {
  it("tells the person plainly, and the migration's name only to the server log", () => {
    const warn = spyWarn();
    const error = errors.mwWaiting("202611200401_main_wam_modul.sql");
    expect(error).toMatchObject({ status: 503, message: "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE." });
    expect(error.message).not.toMatch(/2026|\.sql|migrasi/);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("202611200401_main_wam_modul.sql"));
    warn.mockRestore();
  });

  it("mwFail says the same for a table that is not there yet", () => {
    const warn = spyWarn();
    expect(() => errors.mwFail({ code: "42P01", message: 'relation "mw_x" does not exist' })).toThrow("Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
    warn.mockRestore();
  });
});
