import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BingoLayar, GtsLayar, KaraokeLayar, VoteLayar, WahanaLayar } from "@/lib/main-wam/layar";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";

/*
 * Layar TV and Lihat live on the server: who may open the big screen (the signed key, its version, the app's mode),
 * and what each game's view counts. Made-up people and kelompok only.
 */

vi.mock("server-only", () => ({}));
const lock = vi.hoisted(() => ({ guide: false }));
vi.mock("./kunci", async () => ({ ...(await import("./kunci.test-helper")).openLocks(), lockOf: async () => lock }));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
vi.mock("../config", async original => ({ ...(await original<typeof import("../config")>()), isSupabaseConfigured: () => true }));
vi.mock("../r2", async original => ({ ...(await original<typeof import("../r2")>()), isR2Configured: () => true, presignDownload: async (key: string) => `https://foto.test/${key}` }));
vi.mock("../pra-wam/events", () => ({ listEvents: async () => ({ events: [] }) }));
const { P1, P2 } = vi.hoisted(() => ({ P1: "00000000-0000-4000-a000-000000000601", P2: "00000000-0000-4000-a000-000000000602" }));
const store = vi.hoisted(() => ({ groups: [] as { id: string; number: number; name: string; sort: number; members: { employeeId: string }[] }[], sessions: [] as Record<string, unknown>[] }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: store.groups, migrated: true }), shownSessions: async () => ({ data: store.sessions, migrated: true }) }));
vi.mock("./people", async original => ({ ...(await original<typeof import("./people")>()), mainWamPeople: async () => new Map([[P1, { id: P1, name: "Sari Rahma", photo: `/api/wam/photo/${P1}?v=7` }], [P2, { id: P2, name: "Bu Tati", photo: null }]]) }));
vi.stubEnv("WAM_SESSION_SECRET", "x".repeat(40));

const server = await import("./layar");
const { clearTeamPhotoShare } = await import("./kelompok-foto");
const { controlVote } = await import("./vote");

const G1 = "00000000-0000-4000-a000-000000000401";
const V1 = "00000000-0000-4000-a000-000000000501";
const V2 = "00000000-0000-4000-a000-000000000502";
const NOW = new Date("2027-01-06T13:00:00Z"); // 20.00 WIB
let settings: Record<string, unknown>;
let tables: Record<string, Record<string, unknown>[]>;

function answer(q: Query): Answer {
  if (q.table === "mw_settings") {
    const saved = callsOf(q, "upsert")[0]?.[0] as Record<string, unknown> | undefined;
    if (saved) settings = { ...settings, ...saved };
    return { data: [settings] };
  }
  let rows = tables[q.table] ?? [];
  for (const [column, value] of callsOf(q, "eq")) rows = rows.filter(row => row[column as string] === value);
  for (const [column, values] of callsOf(q, "in")) rows = rows.filter(row => (values as unknown[]).includes(row[column as string]));
  const patch = callsOf(q, "update")[0]?.[0] as Record<string, unknown> | undefined;
  if (patch) rows.forEach(row => Object.assign(row, patch));
  // The database's own cap: 1,000 rows an answer.
  const [from, to] = (callsOf(q, "range")[0] ?? [0, 999]) as [number, number];
  return { data: rows.slice(from, Math.min(to + 1, from + 1000)) };
}

beforeEach(() => {
  newRequest(false);
  server.clearLayarCache();
  clearTeamPhotoShare();
  fake.answer = answer;
  settings = { mode: "uji", module_config: {} };
  store.groups = [1, 2].map(n => ({ id: `g${n}`, number: n, name: n === 1 ? "BINTANG" : "RIMBA", sort: n, members: [1, 2, 3].map(i => ({ employeeId: `p${n}${i}` })) }));
  tables = {};
  store.sessions = [{ id: "s-bingo", title: "Night Bingo di BNS", description: "", status: "terbit", startsAt: "2027-01-06T19:00:00+07:00", endsAt: "2027-01-06T20:30:00+07:00" }];
});

const keyOf = (path: string) => path.split("/")[2];

describe("the TV links", () => {
  it("carry the kelompok's photos under the screen's own key, and give a photo only to that key", async () => {
    tables.mw_groups = [{ id: G1, number: 1, photo_key: "main-wam/kelompok/a.jpg", photo_updated_at: "2027-01-05T01:00:00Z" }, { id: "g2", number: 2, photo_key: null, photo_updated_at: null }];
    const key = keyOf((await server.layarLinks())[0].path);
    expect((await server.layarScreen(key, "vote"))?.teamPhotos).toEqual({ 1: `/api/layar/${key}/tim/1?v=${Date.parse("2027-01-05T01:00:00Z")}` });
    expect(await server.layarTeamPhoto(key, 1)).toBe("https://foto.test/main-wam/kelompok/a.jpg");
    expect(await server.layarTeamPhoto(key, 2)).toBeNull();
    expect(await server.layarTeamPhoto(`layar_${"A".repeat(43)}`, 1)).toBeNull();
  });

  it("open one game each, and stop for a wrong key, an unknown game, mode pra, or once replaced", async () => {
    const [link] = await server.layarLinks();
    const key = keyOf(link.path);
    expect((await server.layarLinks()).map(l => l.game)).toEqual(["guess-the-spot", "karaoke", "night-bingo", "wahana", "vote"]);
    expect((await server.layarScreen(key, "vote"))?.game).toBe("vote");
    expect(await server.layarScreen(`${key.slice(0, -1)}${key.endsWith("A") ? "B" : "A"}`, "vote")).toBeNull();
    expect(await server.layarScreen("", "vote")).toBeNull();
    expect(await server.layarScreen(key, "klasemen")).toBeNull();

    settings.mode = "pra";
    expect(await server.layarScreen(key, "vote")).toBeNull();
    settings.mode = "semua";

    const [fresh] = await server.replaceLayarLinks();
    expect(await server.layarScreen(key, "vote")).toBeNull();
    expect((await server.layarScreen(keyOf(fresh.path), "vote"))?.game).toBe("vote");
  });

  it("keep the other module settings when replaced", async () => {
    settings.module_config = { klasemenTampil: true, demo: false, layar: { versi: 2, voteHasil: V1 } };
    await server.replaceLayarLinks();
    expect(settings.module_config).toMatchObject({ klasemenTampil: true, layar: { versi: 3, voteHasil: V1 } });
  });
});

describe("Lihat live on the participants' phones", () => {
  const person = (roles: string[]) => ({ viewer: { roles }, settings: { modules: {} } }) as unknown as MainWamContext;

  it("is off for every game until the panitia switches one on, and only for participants", async () => {
    expect(await server.liveGames()).toEqual([]);
    expect(await server.mayWatchLive(person(["peserta"]), "vote")).toBe(false);
    expect(await server.mayWatchLive(person(["peserta", "panitia"]), "vote")).toBe(true);
    expect(await server.setLiveGame("vote", true)).toEqual(["vote"]);
    newRequest(false);
    expect(await server.mayWatchLive(person(["peserta"]), "vote")).toBe(true);
    expect(await server.mayWatchLive(person(["peserta"]), "karaoke")).toBe(false);
    lock.guide = true;
    expect([await server.mayWatchLive(person(["peserta"]), "vote"), await server.mayWatchLive(person(["peserta", "panitia"]), "vote")]).toEqual([false, true]);
    lock.guide = false;
  });

  it("switches one game and keeps the others, the TV links and the Vote result; and those keep it", async () => {
    settings.module_config = { klasemenTampil: true, layar: { versi: 2, voteHasil: V1, live: ["karaoke", "bukan-game"] } };
    expect(await server.setLiveGame("wahana", true)).toEqual(["karaoke", "wahana"]);
    expect(settings.module_config).toMatchObject({ klasemenTampil: true, layar: { versi: 2, voteHasil: V1 } });
    newRequest(false);
    await server.replaceLayarLinks();
    expect(settings.module_config).toMatchObject({ layar: { versi: 3, voteHasil: V1, live: ["karaoke", "wahana"] } });
    newRequest(false);
    expect(await server.setLiveGame("karaoke", false)).toEqual(["wahana"]);
  });
});

describe("what a screen counts", () => {
  it("Guess the Spot: members who answered in the open session, and nothing about points or spots", async () => {
    tables = {
      mw_gts_sessions: [
        { id: "s1", title: "Sesi 1", status: "selesai", opens_at: null, closes_at: "2027-01-05T03:00:00Z" },
        { id: "s2", title: "Sesi 2", status: "dibuka", opens_at: "2027-01-06T12:30:00Z", closes_at: "2027-01-06T13:30:00Z" },
      ],
      mw_gts_slots: [1, 2, 3].map(level => ({ session_id: "s2", level })),
      mw_gts_attempts: [["p11", 1], ["p11", 2], ["p21", 1], ["bukan-anggota", 1]].map(([employee_id, level], i) => ({ id: `a${i}`, session_id: "s2", employee_id, level })),
    };
    const view = await server.layarView("guess-the-spot", NOW) as GtsLayar;
    expect(view).toMatchObject({ phase: "jalan", title: "Guess the Spot", closesAt: "2027-01-06T13:30:00Z", levelsDone: 3, levelsTotal: 18 });
    expect(view.teams.map(team => [team.done, team.total])).toEqual([[1, 3], [1, 3]]);
    expect(JSON.stringify(view)).not.toMatch(/point|spot_|guessed/);
  });

  it("Night Bingo: a square once per kelompok, waiting photos, and only photos sah on screen", async () => {
    tables = {
      mw_bingo_cells: ["c1", "c2"].map(id => ({ id, title: `Kotak ${id}` })),
      mw_bingo_submissions: [
        { id: "f5", cell_id: "c2", group_id: "g2", file_key: "f5.jpg", status: "ditinjau" },
        { id: "f4", cell_id: "c1", group_id: "g1", file_key: "f4.jpg", status: "sah" },
        { id: "f3", cell_id: "c1", group_id: "g1", file_key: "f3.jpg", status: "sah" },
        { id: "f2", cell_id: "c1", group_id: "g2", file_key: "f2.jpg", status: "sah" },
        { id: "f1", cell_id: "c2", group_id: "g1", file_key: "f1.jpg", status: "ulangi" },
      ],
    };
    const view = await server.layarView("night-bingo", NOW) as BingoLayar;
    expect(view).toMatchObject({ phase: "jalan", done: 2, total: 4, waiting: 1, startsAt: "2027-01-06T19:00:00+07:00", endsAt: "2027-01-06T20:30:00+07:00" });
    expect(view.photos.map(photo => photo.id)).toEqual(["f4", "f2"]);
    expect(view.photos[0]).toMatchObject({ title: "Kotak c1", team: { number: 1, name: "BINTANG" }, url: "https://foto.test/f4.jpg" });
  });

  it("Night Bingo without a session in the rundown keeps the planned hours, 16.30 to 19.30", async () => {
    store.sessions = [{ id: "s-batal", title: "Night Bingo", description: "", status: "batal", startsAt: "2027-01-06T19:00:00+07:00", endsAt: "2027-01-06T22:00:00+07:00" }];
    expect(await server.layarView("night-bingo", NOW)).toMatchObject({ phase: "selesai", startsAt: "2027-01-06T16:30:00+07:00", endsAt: "2027-01-06T19:30:00+07:00" });
  });

  it("Wahana: people on each ride now, most first, without names", async () => {
    const slot = (id: string, ride_id: string, employee_id: string, expires_at = "2027-01-06T13:20:00Z") => ({ id, ride_id, employee_id, expires_at, released_at: null });
    tables = {
      mw_wahana_rides: [{ id: "r1", name: "Kincir" }, { id: "r2", name: "Kereta" }, { id: "r3", name: "Cadangan", is_reserve: true }],
      mw_wahana_slots: [slot("s1", "r1", "p11"), slot("s2", "r2", "p12"), slot("s3", "r2", "p21"), slot("s4", "r1", "p22", "2027-01-06T12:59:00Z")],
      mw_wahana_submissions: [{ id: "f1", ride_id: "r1", group_id: "g1", file_key: "f1.jpg", status: "sah" }],
    };
    const view = await server.layarView("wahana", NOW) as WahanaLayar;
    expect(view.riding).toEqual([{ id: "r2", name: "Kereta", people: 2 }, { id: "r1", name: "Kincir", people: 1 }]);
    expect(view).toMatchObject({ done: 1, waiting: 0, rides: 2 });
    expect(JSON.stringify(view)).not.toMatch(/p\d\d/);
  });
});

describe("Karaoke", () => {
  beforeEach(() => {
    store.groups[0].members = [{ employeeId: P1 }, { employeeId: "p12" }];
    tables = {
      mw_karaoke_battles: [{ id: "b1", sort: 1, group_a_id: "g1", group_b_id: null, scheduled_time: "20.00", status: "berlangsung" }],
      mw_karaoke_state: [{ id: 1, screen_mode: "vote", active_battle_id: "b1", voting_team: "a", bod_weight_pct: 60, shuffled_at: null }],
      pw_roles: [{ employee_id: P2, role: "bod" }],
      mw_karaoke_votes: [P1, P2].map((voter_id, i) => ({ id: `v${i}`, battle_id: "b1", team_group_id: "g1", voter_id, is_bod: voter_id === P2, vocal: 91, stage: 92, creativity: 93, teamwork: 94 })),
      pw_accounts: [{ employee_id: P1, photo_key: "pra-wam/foto/a.webp", active: true }, { employee_id: P2, photo_key: null, active: true }],
    };
  });

  it("shows who voted by photo or initials, participants and BOD in one count, without a name or a score", async () => {
    const view = await server.layarView("karaoke", NOW) as KaraokeLayar;
    expect(view.voters).toEqual([{ id: P1, initials: "SR", photo: `/api/wam/photo/${P1}?v=7` }, { id: P2, initials: "T", photo: null }]);
    // The kelompok on stage does not score itself, so its two members are not in the count.
    expect(view.total).toBe(4);
    expect(JSON.stringify(view)).not.toMatch(/Sari|Tati|bod|9[1-4]/);
  });

  it("sends no order before the wheel, to the stage screen while it turns, and to phones after it", async () => {
    tables.mw_karaoke_battles = ["g1", "g2", "g1"].map((group, i) => ({ id: `b${i}`, sort: i, group_a_id: i === 2 ? "g3" : group, group_b_id: null, scheduled_time: `20.0${i}`, status: "menunggu" }));
    // Each reading is a new one: a phone's and a TV's are shared for a moment.
    let later = Date.now();
    const told = async (shuffled_at: string | null) => {
      const at = new Date((later += 10_000));
      tables.mw_karaoke_state = [{ id: 1, screen_mode: "jadwal", active_battle_id: null, voting_team: null, bod_weight_pct: 60, shuffled_at }];
      return Promise.all([server.layarView, server.liveView].map(async read => (await read("karaoke", at) as KaraokeLayar).turns.filter(turn => turn.team !== null).length));
    };
    expect(await told(null)).toEqual([0, 0]);
    expect(await told(new Date().toISOString())).toEqual([3, 0]);
    const over = new Date(Date.now() - 60_000).toISOString();
    expect(await told(over)).toEqual([3, 0]);
    tables.pw_settings = [{ key: "mwk_roda_tv", value: { press: over, at: new Date(Date.now() - 10_000).toISOString() } }];
    expect(await told(over)).toEqual([3, 3]);
  });

  it("the stage screen opens the photos with its own key, and only with that", async () => {
    const [{ path }] = await server.layarLinks();
    const key = keyOf(path);
    const view = await server.layarScreen(key, "karaoke") as KaraokeLayar;
    expect(view.voters.map(voter => voter.photo)).toEqual([`/api/layar/${key}/orang/${P1}?v=7`, null]);
    expect(await server.layarVoterPhoto(key, P1)).toBe("https://foto.test/pra-wam/foto/a.webp");
    await expect(server.layarVoterPhoto(key, P2)).rejects.toMatchObject({ status: 404 });
    expect(await server.layarVoterPhoto(`layar_${"A".repeat(43)}`, P1)).toBeNull();
  });

  it("nobody is on screen once the vote is closed", async () => {
    tables.mw_karaoke_state[0].voting_team = null;
    expect((await server.layarView("karaoke", NOW) as KaraokeLayar).voters).toEqual([]);
  });
});

describe("Vote", () => {
  const session = (over: Record<string, unknown>) => ({ description: "", duration_min: 10, opens_at: null, closes_at: null, status: "menunggu", ...over });
  beforeEach(() => {
    tables = {
      mw_vote_sessions: [
        session({ id: V1, title: "Kostum", status: "selesai", opens_at: "2027-01-06T12:00:00Z", closes_at: "2027-01-06T12:10:00Z" }),
        session({ id: V2, title: "Ide" }),
      ],
      mw_vote_options: [{ id: "o1", session_id: V1, label: "Tim BINTANG", sort: 0 }, { id: "o2", session_id: V1, label: "Tim RIMBA", sort: 1 }],
      mw_vote_ballots: [["p11", "o2", 5], ["p21", "o1", 3], ["bod1", "o1", 3], ["bod1", "o2", 4]].map(([voter_id, option_id, score]) => ({ session_id: V1, voter_id, option_id, score, is_bod: voter_id === "bod1" })),
      pw_roles: [{ employee_id: "bod1", role: "bod" }, { employee_id: "bod2", role: "bod" }],
    };
  });
  const look = async () => { server.clearLayarCache(); return await server.layarView("vote", NOW) as VoteLayar; };

  it("keeps the winners off the screen until the panitia shows them, and again after Sembunyikan", async () => {
    expect(await look()).toMatchObject({ stage: "tutup", winners: [], voters: 2, total: 6, bod: { done: 1, total: 2 } });
    const board = await controlVote({ id: V1, action: "tampilkan" }, NOW);
    expect(board.sessions.map(s => s.shown)).toEqual([true, false]);
    expect(await look()).toMatchObject({ stage: "hasil", winners: ["o2", "o1"] });
    await controlVote({ id: V1, action: "sembunyikan" }, NOW);
    expect(await look()).toMatchObject({ stage: "tutup", winners: [] });
  });

  it("in turns: counts who judged the option open now, without its own kelompok", async () => {
    const settings = (bodWeight: number) => ({ turns: true, bodWeight, criteria: { even: true, list: [{ id: "k1", label: "Suara", weight: 100 }] } });
    tables.mw_vote_sessions = [session({ id: V1, title: "Yel-yel", status: "dibuka", active_option_id: "o1", settings: settings(60) })];
    const view = await look();
    // p21 and the juror judged BINTANG; p11 only judged RIMBA before.
    expect(view).toMatchObject({ stage: "buka", turns: true, activeId: "o1", criteria: [{ label: "Suara", weight: 100 }], judges: "semua", voters: 1, bod: { done: 1, total: 2 } });
    expect(view.teams.map(team => team.name)).not.toContain("BINTANG");
    tables.mw_vote_sessions = [session({ id: V1, title: "Yel-yel", status: "dibuka", active_option_id: "o1", settings: settings(100) })];
    expect(await look()).toMatchObject({ judges: "bod", teams: [], voters: 0, bod: { done: 1, total: 2 } });
  });

  it("judged by COE and BOD: one count of jurors, and nothing about the criteria", async () => {
    const settings = { turns: true, bodWeight: 50, coe: true, criteria: { even: true, list: [{ id: "k1", label: "Suara", weight: 100 }] } };
    tables.mw_vote_sessions = [session({ id: V1, title: "Karya", status: "dibuka", active_option_id: "o1", settings })];
    tables.employees = [{ id: "p21", department: "Center of Excellence", position: "Staff", active: true }, { id: "p11", department: "Finance", position: "Staff", active: true }];
    expect(await look()).toMatchObject({ judges: "juri", criteria: [], teams: [], bod: { done: 2, total: 3 } });
  });

  it("shows the next vote as soon as it opens, and does not bring the old result back", async () => {
    await controlVote({ id: V1, action: "tampilkan" }, NOW);
    await controlVote({ id: V2, action: "buka" }, NOW);
    expect(await look()).toMatchObject({ stage: "buka", title: "Ide", session: { index: 2, total: 2 } });
    expect(settings.module_config).toMatchObject({ layar: { voteHasil: null } });
  });

  it("refuses to show a vote that is not closed or has no ballot", async () => {
    await expect(controlVote({ id: V2, action: "tampilkan" }, NOW)).rejects.toMatchObject({ status: 409 });
    tables.mw_vote_ballots = [];
    await expect(controlVote({ id: V1, action: "tampilkan" }, NOW)).rejects.toMatchObject({ status: 409, message: "Belum ada suara di vote ini." });
  });

  it("counts every ballot past the database's 1,000 rows", async () => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ session_id: V1, voter_id: `x${i}`, option_id: "o1", score: 1, is_bod: false }));
    tables.mw_vote_ballots = [...many, ...Array.from({ length: 5 }, (_, i) => ({ session_id: V1, voter_id: `y${i}`, option_id: "o2", score: 5, is_bod: false }))];
    const board = await controlVote({ id: V1, action: "tampilkan" }, NOW);
    expect(board.sessions[0]).toMatchObject({ voters: 1006, winners: ["Tim RIMBA", "Tim BINTANG"] });
  });
});

it("shares one read for a moment, with the clock of each asker", async () => {
  await server.layarView("vote", NOW);
  const reads = fake.queries.length;
  const later = await server.layarView("vote", new Date(NOW.getTime() + 1000));
  expect(fake.queries.length).toBe(reads);
  expect(later.now).toBe("2027-01-06T13:00:01.000Z");
  await server.layarView("vote", new Date(NOW.getTime() + 4000));
  expect(fake.queries.length).toBeGreaterThan(reads);
});
