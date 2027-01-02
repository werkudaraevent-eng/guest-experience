import { mainWamPath } from "@/lib/routes";
import { isLabSession, labSent, type LabBoard, type LabSwitch } from "./ai-lab";
import type { VoteBoard, VoteBoardSession } from "./vote";
import { otherSide, VOTE_EXTRA_MINUTES } from "./vote";
import { gameOfSession, type SessionGame } from "./games";
import { GTS_EXTRA_MINUTES, GTS_OPEN_MINUTES, type GtsControlSession, type GtsControlView } from "./gts";
import { activeTurn, favoritProblem, isScored, stepOf, upcomingTurn, type KaraokeView } from "./karaoke";
import { LAYAR_TITLES, type BingoLayar, type WahanaLayar } from "./layar";
import { clock, dayAt, dayClock } from "./panitia/format";
import { sessionEnd } from "./rundown";
import { BINGO_CLOSE_ASK, bingoDoorText, type BingoHours } from "./bingo";
import { RECAP_CONTROL, RECAP_TITLES, type RecapGame } from "./rekap";
import type { MwSession } from "./types";

/*
 * The board behind the fifth tab (owner, 26 Dec 2026). The interns run the event on the ground, so the first thing on
 * their screen is what is on now and the one next step of each game; the owner's Monitoring is the same board with who
 * opened each game and the tools only the panitia has. One plain sentence per game, one main button, and a question
 * before anything the participants notice. Pure: the server (server/main-wam/panitia/lapangan.ts) hands it what the
 * games' own controls read, and every button calls the same API as those controls.
 */

/** AI Lab is run like a game here, though Agenda opens it as a page of its session. */
export type FieldGame = SessionGame["key"] | "ai-lab";
export type FieldState = "terbuka" | "belum" | "selesai";

/** The body one of the games' own control APIs takes. */
export type FieldCall =
  | { game: "guess-the-spot"; json: { id: string; action: "buka" | "tambah" | "tutup" } }
  | { game: "vote"; json: { id: string; action: "buka" | "tambah" | "tutup" } }
  | { game: "night-bingo"; json: { action: "buka" | "tutup" } }
  | { game: "ai-lab"; json: { now: LabSwitch } }
  | { game: "karaoke"; json: { action: "vote_open" | "finish" | "next" | "spin" } | { action: "favorit"; step: "buka" | "tutup" | "umumkan" } };
export type FieldAction = {
  label: string;
  /** `maju`: the next step of the event, the one big button. `lain`: while it runs by itself (more time, close early). */
  kind: "maju" | "lain";
  call: FieldCall;
  /** Asked first; null for a step that is harmless to repeat. */
  confirm: { title: string; body: string; confirmLabel: string } | null;
  /** What the toast says once it is done. */
  done: string;
};

export type FieldItem = {
  /** Unique on the board: the game, and the session where a game has several. */
  key: string;
  game: FieldGame;
  title: string;
  /** Its full control. */
  href: string;
  state: FieldState;
  /** One plain sentence on how it stands. */
  status: string;
  /** On the "Sekarang" part: open, or its hour in the rundown has come. */
  front: boolean;
  joined: { label: string; done: number; total: number }[];
  actions: FieldAction[];
  /** The control's button while there is no step to take here. */
  link: string;
  /** Monitoring only: who opened it, once it is open. `name` null = not recorded. */
  opener?: { name: string | null; at: string | null };
};

export type FieldReview = { key: "momen" | "bingo" | "wahana" | "misi"; title: string; count: number; href: string };
export type FieldSession = { id: string; title: string; place: string; time: string };

export type FieldBoard = {
  /** When the server read it (ISO). */
  now: string;
  running: FieldSession[];
  /** The next session, only while none is running. */
  next: FieldSession | null;
  items: FieldItem[];
  /** Games that are over and whose recap is not announced yet. */
  recaps?: { game: RecapGame; title: string; href: string }[];
  /** Photos and reports waiting for a person; the ones with none are left out. */
  reviews: FieldReview[];
  /** Mode demo's sample somewhere on the board: a button would change nothing that is saved. */
  sample: boolean;
  /** Names of the parts that could not be read this time. */
  missing: string[];
};

/** An open game can be opened from this long before its session. */
const EARLY_MS = 15 * 60_000;

type Rundown = readonly Pick<MwSession, "id" | "title" | "description" | "place" | "status" | "startsAt" | "endsAt">[];

/** Whether the hour of this game's session has come (from a little before its start until its end). */
export function gameIsOn(sessions: Rundown, game: FieldGame, now: Date): boolean {
  const at = now.getTime();
  return sessions.some(session => session.status === "terbit" && (game === "ai-lab" ? isLabSession(session.title) : gameOfSession(session)?.key === game)
    && Date.parse(session.startsAt) - EARLY_MS <= at && at < Date.parse(sessionEnd(session)));
}

const line = (session: Rundown[number], now: Date): FieldSession => ({
  id: session.id, title: session.title, place: session.place,
  time: `${dayClock(session.startsAt, now)}${session.endsAt ? ` sampai ${clock(session.endsAt)}` : ""}`,
});
/** The sessions on now, and the next one while there is none. */
export function fieldSessions(sessions: Rundown, now: Date): Pick<FieldBoard, "running" | "next"> {
  const at = now.getTime();
  const shown = sessions.filter(session => session.status === "terbit").sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const running = shown.filter(session => Date.parse(session.startsAt) <= at && at < Date.parse(sessionEnd(session)));
  const next = running.length ? undefined : shown.find(session => Date.parse(session.startsAt) > at);
  return { running: running.map(session => line(session, now)), next: next ? line(next, now) : null };
}

/** Its session is on and nobody has opened it: what to wait for. */
const READY = "Jadwalnya sekarang. Buka kalau peserta sudah siap.";
/** A game with nothing made yet still has its row, so its control can be found. */
const emptyItem = (game: FieldGame, title: string, href: string, status: string): FieldItem => ({ key: game, game, title, href, state: "belum", status, front: false, joined: [], actions: [], link: "Lihat detail" });

/* ── One game each ────────────────────────────────────────────────────────────────────────────── */

function gtsItem(session: GtsControlSession, on: boolean, closing: GtsControlView["closing"]): FieldItem {
  const { id, title } = session;
  const photos = session.questions.some(question => question.hasPhoto);
  const state: FieldState = session.open ? "terbuka" : session.status === "belum" ? "belum" : "selesai";
  const call = (action: "buka" | "tambah" | "tutup"): FieldCall => ({ game: "guess-the-spot", json: { id, action } });
  const actions: FieldAction[] = state === "terbuka" ? [
    { label: `Tambah ${GTS_EXTRA_MINUTES} menit`, kind: "lain", call: call("tambah"), done: `Waktu ditambah ${GTS_EXTRA_MINUTES} menit`, confirm: null },
    { label: "Tutup game", kind: "lain", call: call("tutup"), done: `${title} ditutup`, confirm: { title: `Tutup ${title}?`, body: "Peserta tidak bisa main lagi. Jawaban yang sudah masuk tetap tersimpan.", confirmLabel: "Tutup game" } },
  ] : state === "belum" && photos ? [
    { label: "Buka game", kind: "maju", call: call("buka"), done: `${title} dibuka`, confirm: { title: `Buka ${title} sekarang?`, body: `Semua peserta mendapat notifikasi dan bisa main ${closing.arrival ? "sampai kereta tiba" : `selama ${GTS_OPEN_MINUTES} menit`}.`, confirmLabel: "Buka game" } },
  ] : [];
  return {
    key: `guess-the-spot:${id}`, game: "guess-the-spot", title: `Games on Board: ${title}`, href: mainWamPath.gameControl("gts"), state,
    status: state === "terbuka" ? (session.closesAt ? `Dibuka. Tutup sendiri ${dayAt(session.closesAt)}.` : "Dibuka.")
      : state === "selesai" ? "Sudah ditutup." : !photos ? `${session.levels.some(level => level.person) ? "Clue orangnya belum lengkap" : "Fotonya belum diisi"}, jadi belum bisa dibuka.` : session.autoOpenAt ? `Terbuka sendiri jam ${clock(session.autoOpenAt)}.` : on ? READY : "Belum dibuka.",
    front: state === "terbuka" || (on && state === "belum"),
    joined: state === "belum" ? [] : [{ label: "Sudah main", done: session.groups.reduce((sum, group) => sum + group.players, 0), total: session.groups.reduce((sum, group) => sum + group.members, 0) }],
    actions, link: "Lihat detail",
  };
}
export const gtsItems = (view: GtsControlView, on: boolean): FieldItem[] =>
  (view.sessions.length ? view.sessions.map(session => gtsItem(session, on, view.closing)) : [emptyItem("guess-the-spot", LAYAR_TITLES["guess-the-spot"], mainWamPath.gameControl("gts"), "Belum ada game.")]);

/** The vote in front: the open one, else the next to open, else the last. */
export const voteInFront = (sessions: readonly VoteBoardSession[]): VoteBoardSession | null =>
  sessions.find(vote => vote.status === "dibuka") ?? sessions.find(vote => vote.status === "menunggu") ?? sessions.at(-1) ?? null;

/** Asked before a vote opens, here and on its own control. */
export const openVoteQuestion = (vote: Pick<VoteBoardSession, "title" | "durationMin" | "settings">) => ({
  title: `Buka ${vote.title} sekarang?`, confirmLabel: "Buka vote",
  body: vote.settings.coe ? "Hanya juri COE dan BOD yang mendapat notifikasi dan bisa menilai." : vote.settings.turns ? "Semua peserta mendapat notifikasi." : `Semua peserta mendapat notifikasi dan bisa memberi nilai selama ${vote.durationMin} menit.`,
});

export function voteItem(board: VoteBoard, on: boolean): FieldItem {
  const vote = voteInFront(board.sessions);
  if (!vote) return emptyItem("vote", LAYAR_TITLES.vote, mainWamPath.gameControl("vote"), "Belum ada vote.");
  const { turns, bodWeight, coe } = vote.settings;
  const others = otherSide(vote.settings, board);
  const state: FieldState = vote.status === "dibuka" ? "terbuka" : vote.status === "menunggu" ? "belum" : "selesai";
  const call = (action: "buka" | "tambah" | "tutup"): FieldCall => ({ game: "vote", json: { id: vote.id, action } });
  // Judged in turns: the next option is picked on the control itself, so the card leads there.
  const actions: FieldAction[] = state === "terbuka" && !turns ? [
    ...(vote.closesAt ? [{ label: `Tambah ${VOTE_EXTRA_MINUTES} menit`, kind: "lain" as const, call: call("tambah"), done: `Waktu ditambah ${VOTE_EXTRA_MINUTES} menit`, confirm: null }] : []),
    { label: "Tutup vote", kind: "lain", call: call("tutup"), done: "Vote ditutup", confirm: { title: `Tutup ${vote.title}?`, body: `${coe ? "Juri" : "Peserta"} tidak bisa memberi nilai lagi. Juaranya belum tampil di layar.`, confirmLabel: "Tutup vote" } },
  ] : state === "belum" ? [
    { label: "Buka vote", kind: "maju", call: call("buka"), done: "Vote dibuka", confirm: openVoteQuestion(vote) },
  ] : [];
  const active = vote.options.find(option => option.id === vote.activeId);
  const totalBod = board.totalBod;
  return {
    key: `vote:${vote.id}`, game: "vote", title: /^vote\b/i.test(vote.title) ? vote.title : `Vote: ${vote.title}`, href: mainWamPath.gameControl("vote"), state,
    status: state === "terbuka" ? (turns ? (active ? `Dibuka. Sekarang menilai ${active.label}.` : "Dibuka. Pilih yang dinilai berikutnya.") : vote.closesAt ? `Dibuka. Tutup sendiri jam ${clock(vote.closesAt)}.` : "Dibuka.")
      : state === "belum" ? (on ? READY : "Belum dibuka.") : vote.shown ? "Selesai. Juara sedang tampil di layar." : "Sudah ditutup.",
    front: state === "terbuka" || (on && state === "belum"),
    joined: state === "belum" ? [] : [
      ...(bodWeight !== 100 ? [{ label: others.label, done: vote.voters, total: Math.max(vote.voters, others.total) }] : []),
      ...(bodWeight !== 0 && totalBod ? [{ label: "Juri BOD", done: vote.bod, total: Math.max(vote.bod, totalBod) }] : []),
    ],
    actions, link: state === "terbuka" && turns ? "Atur giliran" : "Lihat detail",
  };
}

/** Once it has begun it stays in front until the last kelompok is scored, whatever the rundown says: a show runs late, and a rehearsal is on another day. */
export function karaokeItem(view: KaraokeView, on: boolean): FieldItem {
  const active = activeTurn(view.turns, view.live);
  if (!view.turns.length) return emptyItem("karaoke", LAYAR_TITLES.karaoke, mainWamPath.gameControl("karaoke"), "Urutan tampil belum dibuat.");
  const call = (turn: { group: string }): FieldAction => ({ label: `Panggil ${turn.group}`, kind: "maju", call: { game: "karaoke", json: { action: "next" } }, done: `Giliran ${turn.group}`, confirm: null });
  if (!active) {
    const first = upcomingTurn(view.turns, null);
    const spin: FieldAction = { label: "Putar roda", kind: "maju", call: { game: "karaoke", json: { action: "spin" } }, done: "Roda berputar di layar panggung", confirm: null };
    return {
      key: "karaoke", game: "karaoke", title: LAYAR_TITLES.karaoke, href: mainWamPath.gameControl("karaoke"), state: "belum",
      status: view.order === "roda" ? "Roda sedang mengumumkan urutan tampil." : view.order === "tertutup" ? "Belum mulai. Putar roda untuk mengumumkan urutan tampil." : `Urutan sudah diumumkan. Tampil pertama: ${first?.group}.`,
      front: on, joined: [], actions: view.order === "roda" ? [] : view.order === "tertutup" ? [spin] : first ? [call(first)] : [], link: "Lihat detail",
    };
  }
  const favorit = view.favorit ?? null;
  if (!view.podium && !favoritProblem(view) && favorit?.phase !== "umum") {
    const act = (step: "buka" | "tutup" | "umumkan", label: string, done: string, confirm: FieldAction["confirm"]): FieldAction => ({ label, kind: "maju", call: { game: "karaoke", json: { action: "favorit", step } }, done, confirm });
    return {
      key: "karaoke", game: "karaoke", title: LAYAR_TITLES.karaoke, href: mainWamPath.gameControl("karaoke"), state: favorit?.phase === "buka" ? "terbuka" : "belum", front: true, link: "Lihat detail",
      status: !favorit ? "Semua kelompok sudah tampil dua kali. Vote Favorit belum dibuka." : favorit.phase === "buka" ? "Peserta sedang memilih Penampilan Favorit." : "Vote Favorit ditutup. Pemenangnya belum diumumkan.",
      joined: favorit ? [{ label: "Sudah memilih", done: favorit.voted, total: Math.max(favorit.voted, favorit.total) }] : [],
      actions: [!favorit ? act("buka", "Buka vote Favorit", "Vote Favorit dibuka", null) : favorit.phase === "buka"
        ? act("tutup", "Tutup vote Favorit", "Vote Favorit ditutup", { title: "Tutup vote Favorit?", body: `${favorit.voted} dari ${favorit.total} orang sudah memilih. Bisa dibuka lagi sebelum diumumkan.`, confirmLabel: "Tutup vote" })
        : act("umumkan", "Umumkan Favorit", "Favorit tampil di layar panggung", { title: "Umumkan Favorit?", body: "Pemenangnya langsung tampil di layar panggung.", confirmLabel: "Umumkan" })],
    };
  }
  const step = stepOf(active, view.live);
  const scored = isScored(view, active);
  const next = upcomingTurn(view.turns, active.id);
  const started = view.turns.some(turn => turn.status !== "menunggu");
  const over = step === "done" && !next;
  const state: FieldState = step === "vote" ? "terbuka" : over ? "selesai" : "belum";
  const { audience, audienceTotal, bod, bodTotal } = view.counts;
  const actions: FieldAction[] = step === "vote" ? [
    { label: "Tutup penilaian", kind: "maju", call: { game: "karaoke", json: { action: "finish" } }, done: `Penilaian ${active.group} ditutup`, confirm: { title: `Tutup penilaian ${active.group}?`, body: `${bod < bodTotal ? `Juri BOD baru ${bod} dari ${bodTotal}. ` : ""}Sesudah ditutup, ${active.group} tidak bisa dinilai lagi.`, confirmLabel: "Tutup penilaian" } },
  ] : step === "idle" && !scored ? [
    { label: `${active.group} selesai tampil`, kind: "maju", call: { game: "karaoke", json: { action: "finish" } }, done: `${active.group} selesai tampil`, confirm: null },
  ] : step === "idle" ? [
    { label: `Buka penilaian ${active.group}`, kind: "maju", call: { game: "karaoke", json: { action: "vote_open" } }, done: `${active.group} sedang dinilai`, confirm: { title: `Buka penilaian ${active.group}?`, body: "Buka setelah penampilannya selesai. Peserta langsung bisa memberi nilai.", confirmLabel: "Buka penilaian" } },
  ] : next ? [call(next)] : [];
  return {
    key: "karaoke", game: "karaoke", title: LAYAR_TITLES.karaoke, href: mainWamPath.gameControl("karaoke"), state,
    status: step === "vote" ? `${active.group} sedang dinilai.` : over ? "Semua kelompok sudah tampil." : step === "done" ? `${active.group} selesai. Berikutnya ${next!.group}.` : started ? `Giliran ${active.group}. ${scored ? "Penilaian belum dibuka." : "Putaran kedua, tanpa penilaian."}` : `Belum mulai. Tampil pertama: ${active.group}.`,
    front: !over && (on || started || step === "vote"),
    joined: step === "vote" || (step === "done" && !over && scored) ? [
      { label: "Penonton", done: audience, total: Math.max(audience, audienceTotal) },
      ...(bodTotal ? [{ label: "Juri BOD", done: bod, total: Math.max(bod, bodTotal) }] : []),
    ] : [],
    actions, link: "Lihat detail",
  };
}

const byHours = (hours: { startsAt: string; endsAt: string } | null, now: Date): { state: FieldState; status: string } => {
  if (!hours) return { state: "belum", status: "Jamnya belum ada di rundown." };
  const at = now.getTime();
  if (at < Date.parse(hours.startsAt)) return { state: "belum", status: `Mulai sendiri ${dayClock(hours.startsAt, now)}.` };
  return at < Date.parse(hours.endsAt) ? { state: "terbuka", status: `Berjalan sampai jam ${clock(hours.endsAt)}.` } : { state: "selesai", status: "Sudah selesai." };
};
/** Night Bingo and Wahana open and close by the rundown; what is left to do is looking at photos. */
const photoLink = (waiting: number) => (waiting ? `Cek ${waiting} foto` : "Lihat detail");

export function bingoItem(view: BingoLayar, now: Date): FieldItem {
  const hours = byHours(view, now), gate = view.gate ?? null;
  const state: FieldState = gate ? (gate.state === "buka" ? "terbuka" : "selesai") : hours.state;
  const finished = view.finished ?? [];
  const status = gate || state === "terbuka" ? `${bingoDoorText(view, now.getTime())}.` : hours.status;
  // Closed by hand during its hours it stays in front, so it can be opened again from here.
  const front = state === "terbuka" || (gate?.state === "tutup" && hours.state === "terbuka");
  const actions: FieldAction[] = !front ? [] : state === "terbuka"
    ? [{ label: "Tutup game", kind: "lain", call: { game: "night-bingo", json: { action: "tutup" } }, confirm: BINGO_CLOSE_ASK, done: "Game BNS ditutup" }]
    : [{ label: "Buka lagi", kind: "maju", call: { game: "night-bingo", json: { action: "buka" } }, confirm: null, done: "Game BNS dibuka" }];
  return {
    key: "night-bingo", game: "night-bingo", title: LAYAR_TITLES["night-bingo"], href: mainWamPath.gameControl("bingo"), state,
    status: `${status}${finished.length ? ` Sudah selesai: ${finished.join(", ")}.` : ""}`,
    front,
    joined: state === "belum" || !view.total ? [] : [{ label: "Kotak disetujui", done: view.done, total: view.total }], actions, link: photoLink(view.waiting),
  };
}

export function wahanaItem(view: WahanaLayar, hours: BingoHours | null, now: Date): FieldItem {
  const { state, status } = hours?.gate ? { state: hours.gate.state === "buka" ? "terbuka" as const : "selesai" as const, status: hours.gate.state === "buka" ? "Dibuka panitia." : "Dikunci panitia." } : byHours(hours, now);
  const riding = view.riding.reduce((sum, ride) => sum + ride.people, 0);
  return {
    key: "wahana", game: "wahana", title: LAYAR_TITLES.wahana, href: mainWamPath.gameControl("wahana"), state,
    status: state === "terbuka" ? `${status} ${view.done} foto disetujui${riding ? `, ${riding} orang sedang naik` : ""}.` : status,
    front: state === "terbuka", joined: [], actions: [], link: photoLink(view.waiting),
  };
}

/** Asked before uploads close, here and on its own control. */
export const LAB_CLOSE_ASK = { title: "Tutup unggahan AI Lab?", body: "Kelompok tidak bisa mengunggah atau menghapus file lagi. File yang sudah masuk tetap tersimpan.", confirmLabel: "Tutup unggahan" };

/** How uploads stand, in one sentence. */
export const labStatus = ({ hours, phase }: Pick<LabBoard, "hours" | "phase">, now: Date): string =>
  phase === "belum" ? `Unggahan dibuka sendiri ${dayClock(hours.open, now)}.`
    : phase === "tutup" ? "Unggahan sudah ditutup."
      : hours.close ? `Unggahan dibuka sampai ${dayClock(hours.close, now)}.` : "Unggahan dibuka sampai ditutup panitia.";

/** In front while uploads are open and during its session, when the files are presented. `hidden`: the spill is still closed. */
export function labItem(board: LabBoard, hidden: boolean, on: boolean, now: Date): FieldItem {
  const state: FieldState = board.phase === "buka" ? "terbuka" : board.phase === "belum" ? "belum" : "selesai";
  return {
    key: "ai-lab", game: "ai-lab", title: "AI Lab", href: mainWamPath.gameControl("ai-lab"), state,
    status: `${labStatus(board, now)}${hidden && state === "terbuka" ? " Peserta belum melihatnya karena spill masih ditutup." : ""}`,
    front: state === "terbuka" || on,
    joined: state === "belum" ? [] : [{ label: "Kelompok sudah mengunggah", done: labSent(board), total: board.groups.length }],
    actions: state === "terbuka" ? [{ label: "Tutup unggahan", kind: "lain", call: { game: "ai-lab", json: { now: "tutup" } }, confirm: LAB_CLOSE_ASK, done: "Unggahan AI Lab ditutup" }] : [],
    link: "Lihat file",
  };
}

/** Umumkan rekap waits for a press, so the hub says so until it came. */
export const fieldRecaps = (games: readonly RecapGame[]): NonNullable<FieldBoard["recaps"]> => games.map(game => ({ game, title: RECAP_TITLES[game], href: mainWamPath.gameResults(RECAP_CONTROL[game]) }));

/* ── Waiting for a person ─────────────────────────────────────────────────────────────────────── */

export function fieldReviews(counts: Record<FieldReview["key"], number>): FieldReview[] {
  const all: FieldReview[] = [
    { key: "momen", title: "Laporan di Momen", count: counts.momen, href: mainWamPath.moderation() },
    { key: "misi", title: "Foto misi", count: counts.misi, href: mainWamPath.gameControl("misi") },
    { key: "bingo", title: "Foto BNS Bingo Thriller", count: counts.bingo, href: mainWamPath.gameControl("bingo") },
    { key: "wahana", title: "Foto wahana", count: counts.wahana, href: mainWamPath.gameControl("wahana") },
  ];
  return all.filter(item => item.count > 0);
}
