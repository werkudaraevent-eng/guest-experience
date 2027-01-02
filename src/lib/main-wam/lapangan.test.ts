import { describe, expect, it } from "vitest";
import { sampleGtsControlView, type GtsControlSession, type GtsControlView } from "./gts";
import { sampleKaraokeView, type KaraokeView } from "./karaoke";
import { bingoItem, fieldReviews, fieldSessions, gameIsOn, gtsItems, karaokeItem, labItem, voteInFront, voteItem, wahanaItem, type FieldItem } from "./lapangan";
import type { BingoLayar, WahanaLayar } from "./layar";
import type { VoteBoard, VoteBoardSession } from "./vote";

/* The board behind the fifth tab: what comes to the front, the one next step of each game, and what is asked first. Invented data. */

const at = (time: string) => new Date(`2027-01-06T${time}:00+07:00`);
const session = (id: string, title: string, start: string, end: string | null, extra = {}) =>
  ({ id, title, description: "", place: "Ballroom", status: "terbit" as const, startsAt: at(start).toISOString(), endsAt: end ? at(end).toISOString() : null, ...extra });
const main = (item: FieldItem) => item.actions.find(action => action.kind === "maju");

describe("what is on", () => {
  const rundown = [session("b", "Karaoke Battle", "19:00", "21:00"), session("a", "Sarapan", "07:00", "08:00"), session("x", "Batal", "07:00", "08:00", { status: "batal" })] as Parameters<typeof fieldSessions>[0];

  it("lists the running sessions, and the next one only while none is on", () => {
    expect(fieldSessions(rundown, at("07:30"))).toMatchObject({ running: [{ id: "a" }], next: null });
    expect(fieldSessions(rundown, at("12:00"))).toMatchObject({ running: [], next: { id: "b", title: "Karaoke Battle", place: "Ballroom" } });
    expect(fieldSessions(rundown, at("23:00"))).toEqual({ running: [], next: null });
  });

  it("counts a game as on from 15 minutes before its session until its end", () => {
    expect(gameIsOn(rundown, "karaoke", at("18:40"))).toBe(false);
    expect(gameIsOn(rundown, "karaoke", at("18:46"))).toBe(true);
    expect(gameIsOn(rundown, "karaoke", at("21:01"))).toBe(false);
    expect(gameIsOn(rundown, "vote", at("19:30"))).toBe(false);
  });
});

describe("Games on Board", () => {
  const first = sampleGtsControlView().sessions[0];
  const view = (patch: Partial<GtsControlSession>, photo = true): GtsControlView =>
    ({ sample: false, migrated: true, closing: { at: at("17:02").toISOString(), arrival: true }, sessions: [{ ...first, id: "g1", title: "Sesi 1", open: false, closesAt: null, status: "belum", levels: first.levels.map(level => ({ ...level, hasPhoto: photo })), questions: first.questions.map(question => ({ ...question, hasPhoto: photo })), ...patch }] });

  it("is opened with one button that says what it does to the participants", () => {
    const [item] = gtsItems(view({}), true);
    expect(item).toMatchObject({ key: "guess-the-spot:g1", state: "belum", front: true, joined: [] });
    expect(main(item)).toMatchObject({ label: "Buka game", call: { game: "guess-the-spot", json: { id: "g1", action: "buka" } } });
    expect(main(item)!.confirm!.body).toBe("Semua peserta mendapat notifikasi dan bisa main sampai kereta tiba.");
    expect(gtsItems(view({ autoOpenAt: at("13:00").toISOString() }), false)[0].status).toBe("Terbuka sendiri jam 13.00.");
    expect(gtsItems(view({}), false)[0].front).toBe(false);
  });

  it("cannot be opened without photos, and says so", () => {
    const [item] = gtsItems(view({}, false), true);
    expect(item.actions).toEqual([]);
    expect(item.status).toMatch(/Fotonya belum diisi/);
  });

  it("can be opened when only questions outside the five slots are ready (Tambah orang)", () => {
    const [item] = gtsItems(view({ questions: [{ id: "baru", name: "Raka Contoh", hard: false, hasPhoto: true }] }, false), true);
    expect(main(item)?.label).toBe("Buka game");
    expect(item.status).not.toMatch(/belum bisa dibuka/);
  });

  it("while open: stays in front, says when it closes, gives more time at once and asks before closing", () => {
    const [item] = gtsItems(view({ open: true, status: "dibuka", closesAt: at("10:40").toISOString() }), false);
    expect(item).toMatchObject({ state: "terbuka", front: true, status: "Dibuka. Tutup sendiri Rab, 6 Jan jam 10.40." });
    expect(item.actions.map(action => [action.kind, !!action.confirm])).toEqual([["lain", false], ["lain", true]]);
  });

  it("once closed cannot be opened again from here", () => {
    expect(gtsItems(view({ status: "dibuka" }), true)[0]).toMatchObject({ state: "selesai", front: false, actions: [] });
  });
});

describe("Vote", () => {
  const vote = (patch: Partial<VoteBoardSession> & { settings?: object } = {}) => ({
    id: "v1", title: "Kostum terbaik", status: "menunggu", durationMin: 10, closesAt: null, activeId: null, shown: false, voters: 12, bod: 1,
    options: [{ id: "o1", label: "Tim Bromo" }], ...patch, settings: { turns: false, bodWeight: 50, ...patch.settings },
  }) as unknown as VoteBoardSession;
  const board = (...sessions: VoteBoardSession[]) => ({ sessions, totalVoters: 50, totalBod: 4, demo: false }) as unknown as VoteBoard;

  it("puts the open vote first, then the next to open, then the last", () => {
    const [done, waiting, open] = [vote({ id: "s", status: "selesai" as never }), vote({ id: "m" }), vote({ id: "d", status: "dibuka" as never })];
    expect(voteInFront([done, waiting, open])!.id).toBe("d");
    expect(voteInFront([done, waiting])!.id).toBe("m");
    expect(voteInFront([done])!.id).toBe("s");
    expect(voteItem(board(), true)).toMatchObject({ front: false, actions: [], status: "Belum ada vote." });
  });

  it("opens with one button, closes with a question, and counts participants and BOD apart", () => {
    expect(main(voteItem(board(vote()), true))).toMatchObject({ label: "Buka vote", call: { json: { id: "v1", action: "buka" } } });
    const open = voteItem(board(vote({ status: "dibuka" as never, closesAt: at("10:30").toISOString() } as never)), false);
    expect(open.front).toBe(true);
    expect(open.joined).toEqual([{ label: "Peserta", done: 12, total: 50 }, { label: "Juri BOD", done: 1, total: 4 }]);
    expect(open.actions.find(action => action.label === "Tutup vote")!.confirm).not.toBeNull();
  });

  it("left to the juries: counts the COE instead of the participants", () => {
    const juries = { ...board(vote({ status: "dibuka" as never, settings: { bodWeight: 50, coe: true } as never, voters: 3 })), totalCoe: 6 };
    expect(voteItem(juries, true).joined[0]).toEqual({ label: "Juri COE", done: 3, total: 6 });
  });

  it("judged in turns leads to its own control, where the next option is picked", () => {
    const item = voteItem(board(vote({ status: "dibuka" as never, activeId: "o1", settings: { turns: true, bodWeight: 100 } as never })), true);
    expect(item).toMatchObject({ actions: [], link: "Atur giliran", status: "Dibuka. Sekarang menilai Tim Bromo." });
    expect(item.joined.map(row => row.label)).toEqual(["Juri BOD"]);
  });
});

describe("Karaoke Night", () => {
  const base = sampleKaraokeView();
  const turns = base.turns.map((turn, index) => ({ ...turn, status: index ? ("menunggu" as const) : ("berlangsung" as const) }));
  const view = (patch: Partial<KaraokeView>): KaraokeView => ({ ...base, demo: false, turns, live: { ...base.live, activeId: turns[0].id, voting: false }, ...patch });

  it("walks open, close, call, one step at a time", () => {
    const idle = karaokeItem(view({}), false);
    expect(main(idle)!.call.json).toEqual({ action: "vote_open" });
    const voting = karaokeItem(view({ live: { ...base.live, activeId: turns[0].id, voting: true }, counts: { ...base.counts, bod: 1, bodTotal: 4 } }), false);
    expect(voting).toMatchObject({ state: "terbuka", front: true });
    expect(main(voting)!.call.json).toEqual({ action: "finish" });
    expect(main(voting)!.confirm!.body).toMatch(/Juri BOD baru 1 dari 4/);
    const done = karaokeItem(view({ turns: turns.map((turn, index) => (index ? turn : { ...turn, status: "selesai" as const })) }), false);
    expect(main(done)).toMatchObject({ label: `Panggil ${turns[1].group}`, call: { json: { action: "next" } } });
    const start = (order: KaraokeView["order"]) => main(karaokeItem(view({ order, turns: turns.map(turn => ({ ...turn, status: "menunggu" as const })), live: { ...base.live, activeId: null, voting: false } }), true))?.label;
    expect([start("tertutup"), start("roda"), start("terbuka")]).toEqual(["Putar roda", undefined, `Panggil ${turns[0].group}`]);
    expect(done.front).toBe(true);
  });

  it("does not ask for scores in a second round that is for fun", () => {
    const again = [...turns.map(turn => ({ ...turn, status: "selesai" as const })), { ...turns[0], id: "ulang", status: "menunggu" as const }];
    const free = karaokeItem(view({ turns: again, live: { ...base.live, activeId: "ulang", voting: false } }), true);
    expect(main(free)!.call.json).toEqual({ action: "finish" });
    expect(main(free)!.confirm).toBeNull();
  });

  it("holds the vote for the favourite after the second round, until it is announced", () => {
    const over = [...turns, ...turns.map(turn => ({ ...turn, id: `ulang-${turn.id}` }))].map(turn => ({ ...turn, status: "selesai" as const }));
    const favorit = { phase: "buka" as const, onScreen: true, teams: [], voted: 12, total: 40, winners: [] };
    const item = (patch: Partial<KaraokeView>) => karaokeItem(view({ turns: over, live: { ...base.live, activeId: over.at(-1)!.id, voting: false }, ...patch }), false);
    expect(main(item({}))!.call.json).toEqual({ action: "favorit", step: "buka" });
    expect(item({ favorit })).toMatchObject({ state: "terbuka", front: true, joined: [{ done: 12, total: 40 }] });
    expect(main(item({ favorit }))!.confirm!.body).toContain("12 dari 40");
    expect(main(item({ favorit: { ...favorit, phase: "tutup" } }))!.call.json).toEqual({ action: "favorit", step: "umumkan" });
    expect(item({ favorit: { ...favorit, phase: "umum" } })).toMatchObject({ state: "selesai", actions: [] });
  });

  it("ends after the last performance, and has a row before any order is made", () => {
    expect(karaokeItem(view({ turns: turns.map(turn => ({ ...turn, status: "selesai" as const })) }), true)).toMatchObject({ state: "selesai", front: false, actions: [] });
    expect(karaokeItem(view({ turns: [] }), true)).toMatchObject({ front: false, status: "Urutan tampil belum dibuat." });
  });
});

describe("Night Bingo, Wahana and what waits", () => {
  const hours = { startsAt: at("09:00").toISOString(), endsAt: at("12:30").toISOString() };

  it("open and close by the rundown; only BNS has a button, to close it sooner", () => {
    const bingo = bingoItem({ ...hours, waiting: 2, done: 5, total: 30, finished: ["OPUS", "HAIKU"] } as unknown as BingoLayar, at("10:00"));
    expect(bingo).toMatchObject({ state: "terbuka", front: true, actions: [{ label: "Tutup game", kind: "lain" }], link: "Cek 2 foto", status: "Tutup sendiri jam 12.30, sisa 150 menit. Sudah selesai: OPUS, HAIKU." });
    const wahana = { waiting: 0, done: 3, riding: [{ people: 4 }] } as unknown as WahanaLayar;
    expect(wahanaItem(wahana, hours, at("10:00")).status).toBe("Berjalan sampai jam 12.30. 3 foto disetujui, 4 orang sedang naik.");
    expect(wahanaItem(wahana, null, at("10:00"))).toMatchObject({ state: "belum", front: false, status: "Jamnya belum ada di rundown." });
    expect(wahanaItem(wahana, hours, at("13:00")).state).toBe("selesai");
  });

  it("AI Lab stands in front while uploads are open and during its session, and says while the spill is closed", () => {
    const group = (number: number, files: number) => ({ id: `g${number}`, number, name: `Contoh ${number}`, files: Array.from({ length: files }, (_, n) => ({ id: `f${n}`, name: "a", size: 1, by: "Contoh", at: hours.startsAt })) });
    const lab = { storage: true, hours: { open: hours.startsAt, close: hours.endsAt }, groups: [group(1, 2), group(2, 0)] };
    expect(labItem({ ...lab, phase: "buka" }, false, false, at("10:00"))).toMatchObject({ state: "terbuka", front: true, status: "Unggahan dibuka sampai 12.30.", joined: [{ done: 1, total: 2 }], actions: [{ label: "Tutup unggahan" }] });
    expect(labItem({ ...lab, phase: "buka" }, true, false, at("10:00")).status).toContain("Peserta belum melihatnya");
    expect(labItem({ ...lab, phase: "belum" }, false, false, at("08:00"))).toMatchObject({ state: "belum", front: false, joined: [], actions: [] });
    expect(labItem({ ...lab, phase: "tutup" }, false, true, at("13:00"))).toMatchObject({ state: "selesai", front: true, actions: [], link: "Lihat file" });
    const session = { id: "s", title: "AI Lab", description: "", place: "", status: "terbit" as const, startsAt: hours.startsAt, endsAt: hours.endsAt };
    expect(gameIsOn([session], "ai-lab", at("10:00"))).toBe(true);
    expect(gameIsOn([session], "vote", at("10:00"))).toBe(false);
  });

  it("lists only the queues that have something in them", () => {
    expect(fieldReviews({ momen: 0, misi: 2, bingo: 0, wahana: 1 }).map(item => [item.key, item.count])).toEqual([["misi", 2], ["wahana", 1]]);
  });
});
