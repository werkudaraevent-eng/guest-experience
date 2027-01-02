// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criteriaOf, KARAOKE_CRITERIA, sampleKaraokeView, WHEEL_MS, type KaraokeView } from "@/lib/main-wam/karaoke";
import { PLAIN_VOTE, STAGE_VOTE, type VoteBoard, type VoteBoardSession, type VoteForMe } from "@/lib/main-wam/vote";

/*
 * The panitia's phone on location: the next step is one button, what cannot be taken back asks first, and a vote can
 * be changed while it is open. Made-up names only.
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/wam2026/kelola/game/vote", useRouter: () => ({ push() {}, back() {}, refresh() {}, replace() {} }) }));
import { LangProvider } from "@/components/main-wam/i18n";
type Sent = { method: string; json: Record<string, unknown> };
const net = vi.hoisted(() => ({ sent: [] as Sent[], answer: (() => null) as (sent: Sent) => unknown }));
vi.mock("../../peserta/request", async original => ({
  ...(await original<typeof import("../../peserta/request")>()),
  mwRequest: async (_url: string, init?: { method?: string; json?: Record<string, unknown> }) => {
    const sent = { method: init?.method ?? "GET", json: init?.json ?? {} };
    if (sent.method !== "GET") net.sent.push(sent);
    return { data: net.answer(sent), message: "" };
  },
}));

const { ToastProvider } = await import("@/components/main-wam/ui");
const { VoteControlScreen } = await import("./VoteControlScreen");
const { VoteScreen } = await import("./VoteScreen");
const { KaraokeControlScreen } = await import("../karaoke/KaraokeControlScreen");
const { KaraokeScreen } = await import("../karaoke/KaraokeScreen");

const NOW = new Date("2027-01-06T13:00:00Z");
beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  net.sent = [];
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const tap = async (name: string | RegExp, inside: HTMLElement = document.body) => { fireEvent.click(within(inside).getByRole("button", { name })); await wait(); };
const dialog = () => document.querySelector<HTMLElement>("dialog[open]")!;

const option = (id: string, label: string, voters = 0) => ({ id, label, group: null, voters, bod: 0, ownVoters: 0, ownBod: 0 });
const session = (over: Partial<VoteBoardSession> = {}): VoteBoardSession => ({
  id: "v1", title: "Kostum terbaik", description: "", status: "dibuka", durationMin: 10, closesAt: "2027-01-06T13:04:30Z", voters: 9, bod: 1, winners: [], shown: false,
  settings: PLAIN_VOTE, activeId: null, options: [option("a", "RIMBA", 9), option("b", "AWAN", 9)], ...over,
});
const board = (...sessions: VoteBoardSession[]): VoteBoard => ({ migrated: true, demo: false, totalVoters: 56, totalBod: 2, totalCoe: 6, teams: ["RIMBA", "AWAN"], flexible: true, sessions });
const show = (value: VoteBoard) => { net.answer = () => value; return render(<ToastProvider><VoteControlScreen initial={value} /></ToastProvider>); };

describe("Kendali Vote on the phone", () => {
  it("shows the time left and who voted, and closes only after asking", async () => {
    show(board(session()));
    await wait(10);
    expect(screen.getByRole("timer").textContent).toBe("4:30");
    expect(screen.getByText("9 dari 56")).toBeTruthy();
    expect(screen.getByText("1 dari 2")).toBeTruthy();
    await tap("Tutup vote");
    expect(net.sent).toEqual([]);
    expect(within(dialog()).getByText(/47 peserta belum menilai/)).toBeTruthy();
    net.answer = () => board(session({ status: "selesai", winners: ["RIMBA", "AWAN"] }));
    await tap("Tutup vote", dialog());
    expect(net.sent).toEqual([{ method: "POST", json: { id: "v1", action: "tutup" } }]);
    // The same spot now holds Tampilkan juara: a second tap does not put them on the TV.
    await tap("Tampilkan juara di layar");
    expect(net.sent).toHaveLength(1);
    await tap("Tampilkan juara", dialog());
    expect(net.sent[1].json).toEqual({ id: "v1", action: "tampilkan" });
  });

  it("asks before leaving an option nobody judged, not after one that was", async () => {
    const turns = (activeId: string, voters: number) => board(session({ settings: STAGE_VOTE, closesAt: null, activeId, options: [option("a", "RIMBA", voters), option("b", "AWAN")] }));
    const { unmount } = show(turns("a", 0));
    await tap("Lanjut ke AWAN");
    expect(net.sent).toEqual([]);
    expect(within(dialog()).getByText("Lewati RIMBA?")).toBeTruthy();
    unmount();
    show(turns("a", 9));
    await tap("Lanjut ke AWAN");
    expect(net.sent.map(item => item.json)).toEqual([{ id: "v1", action: "giliran", optionId: "b" }]);
  });

  it("changes an open vote in place: options keep their id, and removing one with votes asks first", async () => {
    show(board(session()));
    await tap("Ubah");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Pilihan 1" }), { target: { value: "RIMBA RAYA" } });
    await tap("Tambah pilihan", dialog());
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Pilihan 3" }), { target: { value: "Tim tamu" } });
    net.answer = () => ({ id: "v1", board: board(session()) });
    await tap("Simpan vote", dialog());
    expect(net.sent[0]).toMatchObject({ method: "PUT", json: { id: "v1", options: [{ id: "a", label: "RIMBA RAYA" }, { id: "b", label: "AWAN" }, { label: "Tim tamu" }] } });
    net.answer = () => board(session());
    await tap("Ubah");
    await tap("Tambah pilihan", dialog());
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Pilihan 3" }), { target: { value: "Tim tamu" } });
    await tap("Hapus AWAN", dialog());
    await tap("Simpan vote", dialog());
    expect(net.sent).toHaveLength(1);
    expect(screen.getByText("Hapus AWAN?")).toBeTruthy();
  });

  it("can be left to the COE and BOD juries, every juror the same, and count in the Klasemen", async () => {
    render(<ToastProvider><VoteControlScreen initial={board(session({ status: "menunggu", voters: 0, bod: 0 }))} /></ToastProvider>);
    await tap("Ubah");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "COE dan BOD" }));
    expect(within(dialog()).getByRole("radio", { name: "COE dan BOD" })).toHaveProperty("ariaChecked", "true");
    expect(within(dialog()).queryByLabelText("Persen juri COE")).toBeNull();
    fireEvent.click(within(dialog()).getByRole("switch", { name: /Masuk Klasemen/ }));
    net.answer = () => ({ id: "v1", board: board(session({ status: "menunggu", settings: { ...PLAIN_VOTE, coe: true, standings: true } })) });
    await tap("Simpan vote", dialog());
    expect(net.sent[0].json.settings).toMatchObject({ bodWeight: null, coe: true, standings: true });
    expect(screen.getByText(/Juri COE dan BOD, suara setara · masuk Klasemen/)).toBeTruthy();
  });

  it("can still weigh the two juries by a percentage", async () => {
    render(<ToastProvider><VoteControlScreen initial={board(session({ status: "menunggu", voters: 0, bod: 0, settings: { ...PLAIN_VOTE, coe: true } }))} /></ToastProvider>);
    await tap("Ubah");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Persen COE dan BOD" }));
    expect(within(dialog()).getByLabelText<HTMLInputElement>("Persen juri COE").value).toBe("50");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Juri setara" }));
    expect(within(dialog()).queryByLabelText("Persen juri COE")).toBeNull();
  });

  it("says so when the counts on screen may be old", async () => {
    show(board(session()));
    net.answer = () => { throw new Error("offline"); };
    await wait(5_100);
    expect(screen.getByText("Sambungan terputus")).toBeTruthy();
    net.answer = () => board(session());
    await wait(5_100);
    expect(screen.queryByText("Sambungan terputus")).toBeNull();
  });
});

describe("a vote changed after I sent mine", () => {
  it("brings the form back with my marks when an option was added", async () => {
    const view = (extra: boolean): VoteForMe => ({ migrated: true, demo: false, vote: {
      id: "v1", title: "Kostum terbaik", description: "", status: "dibuka", durationMin: 10, closesAt: null, options: [{ id: "a", label: "RIMBA", group: null }, ...(extra ? [{ id: "c", label: "Tim tamu", group: null }] : [])],
      ownLeftOut: false, mine: { a: 4 }, criteria: [], marks: {}, turns: false, active: null, bodWeight: null, coeJuror: false, refusal: null,
    } });
    net.answer = () => view(true);
    render(<ToastProvider><VoteScreen initial={view(false)} /></ToastProvider>);
    expect(screen.getByText("Penilaian terkirim")).toBeTruthy();
    await wait(15_100);
    expect(screen.getByText("1 dari 2 dinilai")).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Nilai untuk RIMBA" })).getByRole("button", { name: "4" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Ruang kontrol Karaoke", () => {
  it("closes a kelompok only after asking, and can call any waiting one", async () => {
    const view: KaraokeView = sampleKaraokeView();
    render(<ToastProvider><KaraokeControlScreen initial={view} /></ToastProvider>);
    const active = view.turns.find(turn => turn.id === view.live.activeId)!;
    const last = view.turns.filter(turn => turn.status === "menunggu").at(-1)!;
    await tap("Tutup penilaian");
    expect(within(dialog()).getByText(/Juri BOD baru 1 dari 2/)).toBeTruthy();
    expect(screen.getByText("Sedang dinilai")).toBeTruthy();
    await tap("Tutup penilaian", dialog());
    expect(screen.getByRole("heading", { name: active.group })).toBeTruthy();
    await tap(`Panggil ${last.group} dulu`);
    expect(screen.getByRole("button", { name: `Buka penilaian ${last.group}` })).toBeTruthy();
  });

  it("turns the wheel once for the whole order, then calls one kelompok after the other", async () => {
    const sample = sampleKaraokeView();
    const fresh: KaraokeView = { ...sample, order: "tertutup", turns: sample.turns.map(turn => ({ ...turn, status: "menunggu" as const })), live: { screenMode: "tim", activeId: null, voting: false }, counts: { ...sample.counts, audience: 0, bod: 0 } };
    render(<ToastProvider><KaraokeControlScreen initial={fresh} /></ToastProvider>);
    const [first, second] = fresh.turns.map(turn => turn.group);
    expect(screen.getByText(/Hanya panitia yang melihat urutan ini/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Panggil/ })).toBeNull();
    // Drawing a new order needs no Ubah first.
    await tap("Acak urutan");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Batal" }));
    await tap("Putar roda");
    const wheel = screen.getByRole("region", { name: "Roda urutan tampil" });
    const waiting = () => (wheel.querySelector("ol")!.textContent!.match(/Belum diputar/g) ?? []).length;
    expect(waiting()).toBe(6);
    expect(screen.queryByRole("button")).toBeNull();
    for (const ms of [WHEEL_MS.lead, WHEEL_MS.spin]) await wait(ms + 20);
    expect(waiting()).toBe(5);
    for (let i = 0; i < 5; i++) for (const ms of [WHEEL_MS.hold, WHEEL_MS.spin]) await wait(ms + 20);
    expect(screen.queryByRole("region", { name: "Roda urutan tampil" })).toBeNull();
    await tap("Putar ulang roda");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Batal" }));
    await tap(`Panggil ${first}`);
    await tap(`Buka penilaian ${first}`);
    expect(screen.queryByRole("button", { name: /roda/ })).toBeNull();
    await tap("Tutup penilaian");
    await tap("Tutup penilaian", dialog());
    expect(screen.getByRole("button", { name: `Panggil ${second}` })).toBeTruthy();
    expect(screen.queryByText(/roda/i)).toBeNull();
  });

  it("resets only in mode uji, after saying what goes", async () => {
    const sample = sampleKaraokeView();
    const { unmount } = render(<ToastProvider><KaraokeControlScreen initial={{ ...sample, canReset: false }} /></ToastProvider>);
    expect(screen.queryByRole("button", { name: "Reset Karaoke" })).toBeNull();
    unmount();
    render(<ToastProvider><KaraokeControlScreen initial={{ ...sample, savedVotes: 32 }} /></ToastProvider>);
    await tap("Reset Karaoke");
    expect(within(dialog()).getByText(/32 nilai yang sudah masuk dihapus/)).toBeTruthy();
    expect(screen.getByText("Sedang dinilai")).toBeTruthy();
    await tap("Reset Karaoke", dialog());
    expect(screen.queryByText("Selesai")).toBeNull();
    expect(screen.getByRole("button", { name: "Putar roda" })).toHaveProperty("disabled", false);
  });

  it("adds a second round scored like the first, then tells its best result before the podium", async () => {
    const sample = sampleKaraokeView();
    const over: KaraokeView = { ...sample, turns: sample.turns.map(turn => ({ ...turn, status: "selesai" as const })), live: { screenMode: "selesai", activeId: sample.turns.at(-1)!.id, voting: false } };
    render(<ToastProvider><KaraokeControlScreen initial={over} /></ToastProvider>);
    expect(screen.queryByRole("region", { name: "Penampilan Favorit" })).toBeNull();
    await tap("Tambah putaran kedua");
    const first = over.turns[0].group;
    await tap(`Panggil ${first}`);
    expect(screen.getAllByText(/^Putaran kedua, penampilan 1 dari 6/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: `Buka penilaian ${first}` })).toBeTruthy();
    for (const [i, { group }] of over.turns.entries()) {
      if (i) await tap(`Panggil ${group}`);
      await tap(`Buka penilaian ${group}`);
      await tap("Tutup penilaian");
      await tap("Tutup penilaian", dialog());
    }
    const card = () => screen.getByRole("region", { name: "Penampilan Favorit" });
    expect(within(card()).getByRole("button", { name: "Buka podium dulu" })).toBeTruthy();
    expect(within(card()).getAllByRole("listitem")).toHaveLength(6);
    await tap("Umumkan Favorit");
    expect(within(card()).getByText("Sudah diumumkan")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka podium" })).toBeTruthy();
  });
});

describe("Podium Karaoke di ruang kontrol", () => {
  const sample = sampleKaraokeView();
  const over: KaraokeView = { ...sample, turns: sample.turns.map(turn => ({ ...turn, status: "selesai" as const })), live: { screenMode: "selesai", activeId: sample.turns.at(-1)!.id, voting: false } };

  it("opens one place a press, from the last to the winner, then the whole podium", async () => {
    render(<ToastProvider><KaraokeControlScreen initial={over} /></ToastProvider>);
    await tap("Buka podium");
    const told = () => within(screen.getByRole("region", { name: "Podium" })).queryAllByText("Sudah dibuka").length;
    for (const [i, label] of ["peringkat 6", "peringkat 5", "peringkat 4", "juara 3", "juara 2", "juara 1"].entries()) { expect(told()).toBe(i); await tap(`Buka ${label}`); }
    await tap("Mundur satu");
    expect(told()).toBe(5);
    await tap("Buka juara 1");
    await tap("Tampilkan podium lengkap");
    expect(screen.getAllByText("Podium lengkap").length).toBeGreaterThan(0);
    await tap("Tutup podium");
    expect(screen.getByRole("button", { name: "Buka podium" })).toBeTruthy();
  });

  it("sets the order by hand while nobody else sees it", async () => {
    const fresh: KaraokeView = { ...sample, order: "tertutup", turns: sample.turns.map(turn => ({ ...turn, status: "menunggu" as const })), live: { screenMode: "tim", activeId: null, voting: false } };
    render(<ToastProvider><KaraokeControlScreen initial={fresh} /></ToastProvider>);
    await tap("Ubah");
    const [, second] = fresh.turns;
    await tap(`Naikkan ${second.group}`);
    expect(screen.getByRole("button", { name: "Acak urutan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: `Naikkan ${second.group}` })).toHaveProperty("disabled", true);
  });
});

describe("Karaoke di HP peserta", () => {
  const sample = sampleKaraokeView();
  const active = sample.turns.find(turn => turn.id === sample.live.activeId)!;
  const other = sample.groups.find(group => group.id !== active.groupId)!;
  const show = (view: KaraokeView, group: { id: string; name: string }, isBod = false) =>
    render(<ToastProvider><KaraokeScreen initial={{ ...view, me: { groupId: group.id, groupName: group.name, isBod, mine: null } }} /></ToastProvider>);

  it("gives the form to every other kelompok, and of the one on stage only to a BOD", () => {
    show(sample, other);
    expect(screen.getAllByRole("slider")).toHaveLength(4);
    cleanup();
    show(sample, { id: active.groupId!, name: active.group });
    expect(screen.queryAllByRole("slider")).toHaveLength(0);
    expect(screen.getByText(/Kelompokmu tidak menilai dirinya sendiri/)).toBeTruthy();
    cleanup();
    show(sample, { id: active.groupId!, name: active.group }, true);
    expect(screen.getAllByRole("slider")).toHaveLength(4);
    expect(screen.queryByText(/Kelompokmu/)).toBeNull();
    cleanup();
    const closed: KaraokeView = { ...sample, live: { ...sample.live, voting: false } };
    show(closed, other);
    expect(screen.getByText(/Nilai tiap kelompok, kecuali kelompokmu sendiri\./)).toBeTruthy();
    cleanup();
    show(closed, other, true);
    expect(screen.getByText(/Nilai tiap kelompok\./)).toBeTruthy();
  });

  it("has the same form in the second round, with that round's criteria", () => {
    const criteria = criteriaOf(KARAOKE_CRITERIA, 2).list;
    show({ ...sample, criteria }, other);
    expect(screen.getAllByRole("slider")).toHaveLength(2);
    for (const text of [/Menghibur/, /Penampilan Memikat/, /60%/, /40%/]) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  it("speaks one language, the person's own, criteria included; a name of Admin's own stays as typed", () => {
    const criteria = [...criteriaOf(KARAOKE_CRITERIA, 2).list, { id: "teamwork" as const, label: "Paling heboh", weight: 0 }];
    const { container } = render(<LangProvider lang="en"><ToastProvider><KaraokeScreen initial={{ ...sample, demo: false, criteria, me: { groupId: "lain", groupName: "LAIN", isBod: false, mine: null } }} /></ToastProvider></LangProvider>);
    for (const text of ["Engaging Performance", "Entertaining", "Paling heboh", "Send scores", "Performance order"]) expect(container.textContent).toContain(text);
    expect(container.textContent).not.toMatch(/Menghibur|Memikat|Nilai |Urutan|Menunggu|Selesai|Geser|dari/);
  });

  it("tells the favourite of the second round with its result, and asks for no pick", () => {
    const { id, name } = sample.groups[2];
    show({ ...sample, demo: true, live: { ...sample.live, voting: false }, favorit: { told: true, onScreen: true, winners: [{ id, number: 3, name, percent: 91.7 }] } }, other);
    expect(screen.getByRole("heading", { name: `Penampilan Favorit: ${name}` })).toBeTruthy();
    expect(screen.getByText(/91,7%/)).toBeTruthy();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });
});
