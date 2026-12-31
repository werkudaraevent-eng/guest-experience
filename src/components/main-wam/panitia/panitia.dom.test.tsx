import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ToastProvider } from "@/components/main-wam/ui";
import { mainWamPath } from "@/lib/routes";
import { sampleSessionIds } from "@/lib/main-wam/sample";
import { applyMoves } from "@/lib/main-wam/admin/group-moves";
import { kelompokGroupId, kelompokPersonId, sampleKelompok, sampleKelompokVariant } from "@/lib/main-wam/admin/sample-kelompok";
import { announcePeople, announceSample, attendanceData, groupsBoardSample, moderationComments, moderationHidden, moderationReported, rundownHistory, rundownSessions, sampleDays } from "@/app/dev-preview/wam2026/panitia/sample";
import { ActionsSlotContext } from "@/components/main-wam/shell/ShellSlots";
import { PanitiaApiContext, PanitiaError, type PanitiaApi } from "./api";
import { AbsenManual } from "./AbsenManual";
import { AnnounceForm } from "./AnnounceForm";
import { GroupsPanitia } from "./Groups";
import { Moderation } from "./Moderation";
import { RundownLive } from "./RundownLive";

/* The panitia's and BOD's screens as a person uses them: the sheet, the dialogs, the toasts, the calls. */

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/wam2026" }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
beforeEach(() => { window.history.replaceState(null, "", "/wam2026"); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function fakeApi(overrides: Partial<PanitiaApi> = {}): PanitiaApi {
  return {
    changeSession: vi.fn(async (_id, input) => ({ changed: 3, notified: input.notify, recipients: input.notify ? 122 : 0, versions: {} })),
    silent: vi.fn(async () => undefined),
    attendance: vi.fn(async () => ({ rows: [] })),
    startAdhoc: vi.fn(),
    setPresent: vi.fn(async () => ({ rows: attendanceData().rows.map(row => row.name === "Bima" ? { ...row, checkedInAt: "2027-01-05T03:16:00Z", method: "manual" as const } : row) })),
    announce: vi.fn(async () => ({ id: "00000000-0000-4000-8050-000000000001", count: 122, audience: "Semua peserta", delivery: { sent: 118, failed: 2, removed: 1, people: 122, withoutPhone: announcePeople.filter(person => !person.phone).slice(0, 4).map(person => person.id), ready: true, dropped: 0 } })),
    announceTest: vi.fn(async () => ({ sent: 1, failed: 0, phones: 1 })),
    unpin: vi.fn(async () => undefined),
    removeAnnouncement: vi.fn(async () => undefined),
    moderate: vi.fn(async () => undefined),
    moderateComment: vi.fn(async () => undefined),
    setGroupCoordinator: vi.fn(async (id, employeeId) => ({ groups: sampleKelompok().map(group => group.id !== id ? group : { ...group, members: group.members.map(member => ({ ...member, coordinator: member.employeeId === employeeId })) }) })),
    moveGroupMembers: vi.fn(async moves => {
      const result = applyMoves(sampleKelompok(), moves);
      if (!result.ok) throw new PanitiaError(result.error, 404);
      return { groups: result.plan.groups, moved: result.plan.moves.length, lostCoordinators: result.plan.lostCoordinators.length };
    }),
    refresh: vi.fn(),
    navigate: vi.fn(),
    ...overrides,
  };
}
/** Lets the kit's history steps finish (jsdom moves through history asynchronously, as browsers do). */
const settle = (ms = 40) => act(() => new Promise<void>(resolve => { window.setTimeout(resolve, ms); }));
const withApi = (api: PanitiaApi, node: ReactNode) => render(<ToastProvider><PanitiaApiContext.Provider value={api}>{node}</PanitiaApiContext.Provider></ToastProvider>);
const rundown = (api: PanitiaApi, variant: "awal" | "silent-dibuka" = "awal", now = "2027-01-05T10:15:00+07:00") => withApi(api,
  <RundownLive migrated day={2} days={sampleDays(2, mainWamPath.rundownLive)} sessions={rundownSessions(variant)} history={rundownHistory} recipients={122} now={now} me="Dimas" />);

describe("Rundown live (K02) and Ubah jam (K03)", () => {
  it("shows the day, the running session, Silent Meeting's state and who changed what", () => {
    rundown(fakeApi());
    expect(screen.getByText("Sedang berlangsung")).toBeTruthy();
    expect(screen.getByText("Belum dibuka")).toBeTruthy();
    expect(screen.getByText("diubah Dimas · 08.05")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka Silent Meeting" })).toBeTruthy();
    // A session that is over has nothing to change.
    expect(screen.queryByRole("button", { name: "Ubah jam Wellness pagi" })).toBeNull();
  });

  it("moves the sessions it runs into, tells everyone, and marks the rows (prototype K03 → K02__status)", async () => {
    const api = fakeApi();
    rundown(api);
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" }));
    const sheet = screen.getByRole("dialog", { name: "Ubah jam · Pemaparan departemen" });
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "12.30" } });
    expect(within(sheet).getByText("Tadinya 08.00–12.00 · +30 menit")).toBeTruthy();
    expect(within(sheet).getByText("Sesi berikutnya ikut bergeser +30 menit")).toBeTruthy();
    expect(within(sheet).getByRole("checkbox", { name: /Makan siang/ }).getAttribute("aria-checked")).toBe("true");
    expect(within(sheet).getByRole("checkbox", { name: /Team building/ }).getAttribute("aria-checked")).toBe("false");
    expect(within(sheet).getByText("Notifikasi ke 122 orang")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(screen.getByText("Kabar terkirim ke 122 orang")).toBeTruthy());
    expect(api.changeSession).toHaveBeenCalledWith(sampleSessionIds.pemaparan, expect.objectContaining({
      action: "jam", notify: true, shift: [{ id: sampleSessionIds["makan-siang-2"], version: expect.any(String) }, { id: sampleSessionIds.silent, version: expect.any(String) }],
    }));
    expect(screen.getAllByText(/diubah Dimas/).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("08.00–12.30")).toBeTruthy();
  });

  it("stops Simpan while a session that stays clashes, with the reason next to it (prototype K03__status)", () => {
    rundown(fakeApi());
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" }));
    const sheet = screen.getByRole("dialog");
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "13.00" } });
    fireEvent.click(within(sheet).getByRole("checkbox", { name: /Team building/ }));
    expect(within(sheet).getByText("Bentrok. Centang atau ubah jamnya.")).toBeTruthy();
    expect((within(sheet).getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says who changed it meanwhile and offers to reload", async () => {
    const api = fakeApi({ changeSession: vi.fn(async () => { throw new PanitiaError("Jadwal ini baru saja diubah Sari. Muat ulang untuk melihat jam terbaru.", 409); }) });
    rundown(api);
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" }));
    const sheet = screen.getByRole("dialog");
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "12.30" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(within(sheet).getByText(/baru saja diubah Sari/)).toBeTruthy());
    fireEvent.click(within(sheet).getByRole("button", { name: "Muat ulang" }));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("hands focus back to the row's Ubah jam when the sheet closes, and starts over when it opens again (audit T-K01)", async () => {
    rundown(fakeApi());
    const opener = screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" });
    opener.focus();
    fireEvent.click(opener);
    const sheet = screen.getByRole("dialog", { name: "Ubah jam · Pemaparan departemen" });
    expect(sheet.contains(document.activeElement)).toBe(true);
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "12.30" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog", { name: "Ubah jam · Pemaparan departemen" })).toBeNull();
    expect(document.activeElement).toBe(opener);
    await settle();
    // Esc closes too, and focus comes back the same way; the typed time is not kept.
    fireEvent.click(opener);
    const again = screen.getByRole("dialog", { name: "Ubah jam · Pemaparan departemen" });
    expect((within(again).getByLabelText("Selesai") as HTMLInputElement).value).toBe("12.00");
    fireEvent.keyDown(again, { key: "Escape" });
    expect(document.activeElement).toBe(opener);
    await settle();
    expect((window.history.state as { mwSheet?: string } | null)?.mwSheet).toBeUndefined();
  });

  it("goes from the session menu straight to a dialog or a sheet, without a stand-in (afterModal removed)", async () => {
    const api = fakeApi();
    rundown(api);
    const menu = screen.getByRole("button", { name: "Pilihan sesi Makan siang" });
    menu.focus();
    fireEvent.click(menu);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Makan siang" })).getByRole("button", { name: "Batalkan sesi" }));
    await settle();
    // The menu let go of its history entry; the dialog took it over and is still open.
    expect(screen.queryByRole("dialog", { name: "Makan siang" })).toBeNull();
    const dialog = screen.getByRole("alertdialog", { name: "Batalkan sesi ini?" });
    expect((window.history.state as { mwSheet?: string } | null)?.mwSheet).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Kembali" }));
    expect(document.activeElement).toBe(menu);
    await settle();
    expect((window.history.state as { mwSheet?: string } | null)?.mwSheet).toBeUndefined();

    fireEvent.click(menu);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Makan siang" })).getByRole("button", { name: "Pindah tempat" }));
    await settle(80);
    const sheet = screen.getByRole("dialog", { name: "Pindah tempat · Makan siang" });
    fireEvent.change(within(sheet).getByLabelText("Tempat"), { target: { value: "Lawn" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(api.changeSession).toHaveBeenCalledWith(sampleSessionIds["makan-siang-2"], expect.objectContaining({ action: "tempat", place: "Lawn" })));
  });

  it("runs past midnight: Selesai at or before Mulai ends the next day, after asking (audit R10)", async () => {
    const api = fakeApi();
    rundown(api);
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Batu Night Spectacular" }));
    const sheet = screen.getByRole("dialog", { name: "Ubah jam · Batu Night Spectacular" });
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "00.30" } });
    expect(within(sheet).getByText("Selesai besok, Rab, 6 Jan · 00.30")).toBeTruthy();
    expect(within(sheet).queryByText("Jam selesai harus setelah jam mulai.")).toBeNull();
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
    const ask = screen.getByRole("alertdialog", { name: "Selesai keesokan harinya?" });
    expect(within(ask).getByText("Batu Night Spectacular selesai Rab, 6 Jan · 00.30.")).toBeTruthy();
    expect(api.changeSession).not.toHaveBeenCalled();
    // Batal goes back to the sheet, nothing saved.
    fireEvent.click(within(ask).getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Ubah jam · Batu Night Spectacular" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Selesai keesokan harinya?" })).getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(api.changeSession).toHaveBeenCalledWith(sampleSessionIds.bns, expect.objectContaining({
      action: "jam", startsAt: new Date("2027-01-05T19:30:00+07:00").toISOString(), endsAt: new Date("2027-01-06T00:30:00+07:00").toISOString(),
    })));
    // Longer than 12 hours is a typo.
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Batu Night Spectacular" }));
    const typo = screen.getByRole("dialog", { name: "Ubah jam · Batu Night Spectacular" });
    fireEvent.change(within(typo).getByLabelText("Selesai"), { target: { value: "11.00" } });
    expect(within(typo).getByText("Jam selesai harus setelah jam mulai.")).toBeTruthy();
  });

  it("closes an open Silent Meeting only after asking (area D's control)", async () => {
    const api = fakeApi();
    rundown(api, "silent-dibuka", "2027-01-05T14:40:00+07:00");
    // While open: its state only, never a count (audit H2).
    expect(screen.getByText("Dibuka")).toBeTruthy();
    expect(screen.queryByText(/masukan/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tutup Silent Meeting" }));
    const dialog = screen.getByRole("alertdialog", { name: "Tutup sekarang?" });
    // Closing is final, and the dialog says so.
    expect(within(dialog).getByText("Peserta tidak bisa mengirim masukan lagi. Silent Meeting tidak bisa dibuka lagi.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tutup" }));
    await waitFor(() => expect(api.silent).toHaveBeenCalledWith(expect.any(String), "tutup"));
  });
});

describe("Absen sesi (K05)", () => {
  it("records someone present with Urungkan, and finds by name", async () => {
    const api = fakeApi();
    const data = attendanceData();
    withApi(api, <AbsenManual {...data} />);
    expect(screen.getByText("112 dari 120 hadir")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Belum hadir (8)" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Catat hadir Bima" }));
    expect(screen.getByRole("radio", { name: "Belum hadir (7)" })).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Bima dicatat hadir")).toBeTruthy());
    expect(screen.getByRole("button", { name: "Urungkan" })).toBeTruthy();
    expect(api.setPresent).toHaveBeenCalledWith(data.session!.id, { employeeId: expect.any(String), present: true });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tar" } });
    expect(screen.getAllByRole("button", { name: /^Catat hadir/ }).map(button => button.getAttribute("aria-label"))).toEqual(["Catat hadir Tari"]);
  });

  it("shows how each one checked in, and Semua sudah hadir when nobody is missing", () => {
    withApi(fakeApi(), <AbsenManual {...attendanceData()} initialTab="hadir" />);
    expect(screen.getAllByText("07.52 · Scan QR").length).toBeGreaterThan(0);
    expect(screen.getByText("08.10 · Dicatat panitia")).toBeTruthy();
    cleanup();
    withApi(fakeApi(), <AbsenManual {...attendanceData(true)} />);
    expect(screen.getByText("Semua sudah hadir.")).toBeTruthy();
  });
});

describe("Absen sesi: the QR hidden (QR_ABSEN_VISIBLE false, KONTRAK 41)", () => {
  const slotted = (ui: ReactNode) => {
    const slot = document.body.appendChild(document.createElement("div"));
    return render(<ActionsSlotContext.Provider value={slot}><ToastProvider><PanitiaApiContext.Provider value={fakeApi()}>{ui}</PanitiaApiContext.Provider></ToastProvider></ActionsSlotContext.Provider>);
  };

  it("has no \"Tampilkan QR sesi\" button by default, but shows it when the QR is on; Mode tablet and the manual list stay", () => {
    const data = attendanceData();
    slotted(<AbsenManual {...data} />);
    expect(screen.queryByRole("link", { name: "Tampilkan QR sesi" })).toBeNull();
    expect(screen.getByRole("link", { name: "Mode tablet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Catat hadir Bima" })).toBeTruthy();
    cleanup();
    slotted(<AbsenManual {...data} qr />);
    expect(screen.getByRole("link", { name: "Tampilkan QR sesi" })).toBeTruthy();
  });

  it("does not mention a QR scan in the hint of the Hadir tab", () => {
    slotted(<AbsenManual {...attendanceData()} initialTab="hadir" />);
    expect(screen.getByText("Ketuk nama yang dicatat panitia untuk membatalkan.")).toBeTruthy();
    expect(screen.queryByText(/Scan QR tidak bisa dibatalkan/)).toBeNull();
  });
});

describe("Absen sesi: Mode tablet", () => {
  it("offers Mode tablet for the session on screen, a link to the tablet screen", () => {
    const data = attendanceData();
    withApi(fakeApi(), <AbsenManual {...data} />);
    expect(screen.getByRole("link", { name: "Mode tablet" }).getAttribute("href")).toBe(mainWamPath.attendanceTablet(data.session!.id));
  });
});

describe("Absen sesi: Batalkan hadir (audit L8)", () => {
  it("offers Batalkan hadir only for someone panitia recorded, never for a QR scan", async () => {
    const data = attendanceData();
    const sari = data.rows.find(row => row.name === "Sari")!;
    const api = fakeApi({ setPresent: vi.fn(async () => ({ rows: data.rows.map(row => row.id === sari.id ? { ...row, checkedInAt: null, method: null } : row) })) });
    withApi(api, <AbsenManual {...data} initialTab="hadir" qr />);
    // Rani scanned the QR herself: her row is not a button.
    expect(screen.getByText("Rani")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Rani/ })).toBeNull();
    expect(screen.getByText("Ketuk nama yang dicatat panitia untuk membatalkan. Scan QR tidak bisa dibatalkan.")).toBeTruthy();
    // Sari was recorded by panitia: her row opens Batalkan hadir; its name is what it shows (WCAG 2.5.3).
    const row = screen.getByRole("button", { name: /^Sari/ });
    expect(row.getAttribute("aria-label")).toBeNull();
    fireEvent.click(row);
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Batalkan hadir Sari?" })).getByRole("button", { name: "Batalkan hadir" }));
    await waitFor(() => expect(api.setPresent).toHaveBeenCalledWith(data.session!.id, { employeeId: sari.id, present: false }));
    await waitFor(() => expect(screen.getByText("Sari kembali ke Belum hadir")).toBeTruthy());
  });

  it("puts the row back and says why when the server refuses (a QR scan came in meanwhile)", async () => {
    const data = attendanceData();
    const api = fakeApi({ setPresent: vi.fn(async () => { throw new PanitiaError("Sari absen lewat scan QR. Absen ini tidak bisa dibatalkan panitia.", 409); }) });
    withApi(api, <AbsenManual {...data} initialTab="hadir" />);
    fireEvent.click(screen.getByRole("button", { name: /^Sari/ }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Batalkan hadir" }));
    await waitFor(() => expect(screen.getByText("Sari absen lewat scan QR. Absen ini tidak bisa dibatalkan panitia.")).toBeTruthy());
    expect(screen.getByText("08.10 · Dicatat panitia")).toBeTruthy();
  });
});

describe("Kirim pengumuman (K06)", () => {
  it("asks for a title, then asks before sending to everyone", async () => {
    const api = fakeApi();
    withApi(api, <AnnounceForm {...announceSample} sent={[]} now="2027-01-05T10:28:00+07:00" />);
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText("Judul wajib diisi.")).toBeTruthy();
    expect(api.announce).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Team building mulai 15.00 di Lawn" } });
    fireEvent.change(screen.getByLabelText("Isi"), { target: { value: "Pakai kaos kelompok dan sepatu olahraga." } });
    expect(screen.getByText("33/60")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    const dialog = screen.getByRole("alertdialog", { name: "Kirim ke 122 orang?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Kirim" }));
    // What it reached, said at once: phones that took it, those that failed, the people with no phone.
    const result = await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(within(result).getByText("Terkirim ke 118 perangkat · gagal 2 · tanpa perangkat 4")).toBeTruthy();
    expect(within(result).getByText("Masuk ke lonceng 122 orang.")).toBeTruthy();
    expect(api.announce).toHaveBeenCalledWith({ title: "Team building mulai 15.00 di Lawn", body: "Pakai kaos kelompok dan sepatu olahraga.", audience: { type: "semua" }, pinnedUntil: null });
    // The same line stays on the sent list for this session, and the form starts over.
    expect((screen.getByLabelText("Judul") as HTMLInputElement).value).toBe("");
    fireEvent.click(within(result).getByRole("button", { name: "Selesai" }));
    expect(api.navigate).toHaveBeenCalledWith(mainWamPath.committee);
  });

  it("Sebut nama: puts the name in front, shows how one recipient reads it, and lists it as sent without a name", async () => {
    const api = fakeApi();
    withApi(api, <AnnounceForm {...announceSample} sent={[]} now="2027-01-05T10:28:00+07:00" />);
    const title = screen.getByLabelText("Judul") as HTMLInputElement;
    const chip = screen.getByRole("button", { name: "Nama di judul" });
    // Only a name is not a title.
    fireEvent.click(chip);
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText("Tulis judulnya juga, bukan hanya nama.")).toBeTruthy();
    fireEvent.click(chip);
    expect([title.value, chip.getAttribute("aria-pressed")]).toEqual(["", "false"]);
    fireEvent.change(title, { target: { value: "bus berangkat sekarang" } });
    fireEvent.click(chip);
    expect([title.value, chip.getAttribute("aria-pressed")]).toEqual(["{nama}, bus berangkat sekarang", "true"]);
    // In the text it opens as its own sentence, and comes off again without touching what was typed.
    const body = screen.getByLabelText("Isi") as HTMLTextAreaElement;
    fireEvent.change(body, { target: { value: "Kumpul di lobi." } });
    fireEvent.click(screen.getByRole("button", { name: "Nama di isi" }));
    expect(body.value).toBe("Halo {nama}. Kumpul di lobi.");
    fireEvent.click(screen.getByRole("button", { name: "Nama di isi" }));
    expect(body.value).toBe("Kumpul di lobi.");
    const name = screen.getByText(/^Contoh yang dibaca /).textContent!.replace("Contoh yang dibaca ", "");
    expect(screen.getByText(`${name}, bus berangkat sekarang`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kirim" }));
    const result = await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(api.announce).toHaveBeenCalledWith(expect.objectContaining({ title: "{nama}, bus berangkat sekarang" }));
    fireEvent.click(within(result).getByRole("button", { name: "Selesai" }));
    expect(screen.getByText("Bus berangkat sekarang")).toBeTruthy();
  });

  it("Sebut nama: says when the title has no room for a name, and keeps what was typed", () => {
    withApi(fakeApi(), <AnnounceForm {...announceSample} sent={[]} now="2027-01-05T10:28:00+07:00" />);
    const long = "x".repeat(55);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: long } });
    fireEvent.click(screen.getByRole("button", { name: "Nama di judul" }));
    expect(screen.getByText("Tidak cukup tempat untuk nama. Pendekkan dulu.")).toBeTruthy();
    expect((screen.getByLabelText("Judul") as HTMLInputElement).value).toBe(long);
  });

  it("goes from a sent announcement straight to Hapus, and Batal hands focus back (afterModal removed)", async () => {
    const api = fakeApi();
    withApi(api, <AnnounceForm {...announceSample} now="2027-01-05T10:28:00+07:00" />);
    const item = announceSample.sent[0];
    const opener = screen.getByRole("button", { name: new RegExp(`^${item.title}`) });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.click(within(screen.getByRole("dialog", { name: item.title })).getByRole("button", { name: "Hapus" }));
    await settle();
    const dialog = screen.getByRole("alertdialog", { name: "Hapus pengumuman ini?" });
    expect(screen.queryByRole("dialog", { name: item.title })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Batal" }));
    expect(document.activeElement).toBe(opener);
    await settle();
    fireEvent.click(opener);
    fireEvent.click(within(screen.getByRole("dialog", { name: item.title })).getByRole("button", { name: "Hapus" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Hapus pengumuman ini?" })).getByRole("button", { name: "Hapus pengumuman" }));
    await waitFor(() => expect(api.removeAnnouncement).toHaveBeenCalledWith(item.id));
  });

  it("sends to the chosen department and pins until a time", async () => {
    const api = fakeApi();
    withApi(api, <AnnounceForm {...announceSample} sent={[]} now="2027-01-05T10:28:00+07:00" />);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul di pos" } });
    fireEvent.click(screen.getByRole("radio", { name: /Departemen tertentu/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /CoE/ }));
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    fireEvent.click(screen.getByRole("switch", { name: "Sematkan di Beranda" }));
    fireEvent.change(screen.getByLabelText("Sampai"), { target: { value: "15.00" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Kirim ke 30 orang?" })).getByRole("button", { name: "Kirim" }));
    await waitFor(() => expect(api.announce).toHaveBeenCalled());
    expect(api.announce).toHaveBeenCalledWith(expect.objectContaining({ audience: { type: "departemen", departments: ["CoE"] }, pinnedUntil: new Date("2027-01-05T15:00:00+07:00").toISOString() }));
  });
});

describe("Kirim pengumuman: Pilih orang (K06, KONTRAK 45)", () => {
  const form = (api: PanitiaApi) => withApi(api, <AnnounceForm {...announceSample} sent={[]} now="2027-01-05T10:28:00+07:00" />);
  const first = announcePeople[2];
  const second = announcePeople[3];

  it("tells how many it reaches, how many have a phone on, and who only has the bell", () => {
    form(fakeApi());
    const noPhone = announcePeople.filter(person => !person.phone).length;
    expect(screen.getByText(`Menjangkau 122 orang · ${122 - noPhone} dengan notifikasi HP aktif · ${noPhone} hanya di lonceng`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat siapa" }));
    const who = screen.getByRole("dialog", { name: "Hanya di lonceng" });
    expect(within(who).getAllByRole("listitem")).toHaveLength(noPhone);
    expect(within(who).getByText(/kabari lewat cara lain/)).toBeTruthy();
  });

  it("chooses people one by one or by department, shows them as chips, and sends exactly them", async () => {
    const api = fakeApi();
    form(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul di pos" } });
    fireEvent.click(screen.getByRole("radio", { name: /Pilih orang/ }));
    const picker = screen.getByRole("dialog", { name: "Pilih penerima" });
    expect(within(picker).getByText("0 dipilih")).toBeTruthy();
    fireEvent.click(within(picker).getByRole("checkbox", { name: new RegExp(first.name) }));
    fireEvent.click(within(picker).getByRole("checkbox", { name: new RegExp(second.name) }));
    expect(within(picker).getByText("2 dipilih")).toBeTruthy();
    // A chip above the list takes one off again.
    fireEvent.click(within(picker).getByRole("button", { name: `Lepas ${second.name} dari pilihan` }));
    expect(within(picker).getByText("1 dipilih")).toBeTruthy();
    // "Pilih semua di departemen": Finance has 16 people, added to the one already chosen.
    fireEvent.change(within(picker).getByLabelText("Pilih semua di satu departemen"), { target: { value: "Finance" } });
    const finance = announcePeople.filter(person => person.department === "Finance").length;
    expect(within(picker).getByText(`${new Set([first.id, ...announcePeople.filter(person => person.department === "Finance").map(person => person.id)]).size} dipilih`)).toBeTruthy();
    expect(finance).toBe(16);
    fireEvent.click(within(picker).getByRole("button", { name: "Kosongkan" }));
    expect(within(picker).getByText("0 dipilih")).toBeTruthy();
    fireEvent.click(within(picker).getByRole("checkbox", { name: new RegExp(first.name) }));
    fireEvent.click(within(picker).getByRole("button", { name: /Selesai/ }));
    await settle();
    expect(screen.getByText("1 dipilih")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Kirim ke 1 orang?" })).getByRole("button", { name: "Kirim" }));
    await waitFor(() => expect(api.announce).toHaveBeenCalled());
    expect(api.announce).toHaveBeenCalledWith({ title: "Kumpul di pos", body: "", audience: { type: "orang", ids: [first.id] }, pinnedUntil: null });
  });

  it("searches by name or department, and chooses everyone that shows", () => {
    form(fakeApi());
    fireEvent.click(screen.getByRole("radio", { name: /Pilih orang/ }));
    const picker = screen.getByRole("dialog", { name: "Pilih penerima" });
    fireEvent.change(within(picker).getByLabelText("Cari orang"), { target: { value: "corporate" } });
    expect(within(picker).getAllByRole("checkbox")).toHaveLength(8);
    fireEvent.click(within(picker).getByRole("button", { name: "Pilih yang tampil (8)" }));
    expect(within(picker).getByText("8 dipilih")).toBeTruthy();
    fireEvent.change(within(picker).getByLabelText("Cari orang"), { target: { value: "tidak-ada-nama-ini" } });
    expect(within(picker).getByText("Tidak ada yang cocok dengan pencarianmu.")).toBeTruthy();
  });

  it("will not send to nobody", () => {
    const api = fakeApi();
    form(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul" } });
    fireEvent.click(screen.getByRole("radio", { name: /Pilih orang/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilih penerima" })).getByRole("button", { name: /Selesai/ }));
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(screen.getByText("Pilih minimal satu orang.")).toBeTruthy();
    expect(api.announce).not.toHaveBeenCalled();
  });

  it("lists who has no device from the result, and says so honestly when the server has no push keys", async () => {
    const api = fakeApi({ announce: vi.fn(async () => ({ id: "00000000-0000-4000-8050-000000000002", count: 122, audience: "Semua peserta", delivery: { sent: 0, failed: 0, removed: 0, people: 122, withoutPhone: announcePeople.map(person => person.id), ready: false, dropped: 0 } })) });
    form(api);
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul" } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kirim" }));
    const result = await screen.findByRole("dialog", { name: "Pengumuman terkirim" });
    expect(within(result).getAllByText(/belum disiapkan di server/).length).toBeGreaterThan(0);
    fireEvent.click(within(result).getByRole("button", { name: "Lihat siapa yang tanpa perangkat" }));
    expect(screen.getByRole("dialog", { name: "Hanya di lonceng" })).toBeTruthy();
  });

  it("sends a test to the panitia's own phones only, after asking for a title", async () => {
    const api = fakeApi();
    form(api);
    fireEvent.click(screen.getByRole("button", { name: "Kirim tes ke saya" }));
    expect(api.announceTest).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Kumpul di pos" } });
    fireEvent.change(screen.getByLabelText("Isi"), { target: { value: "Bawa botol." } });
    fireEvent.click(screen.getByRole("button", { name: "Kirim tes ke saya" }));
    await waitFor(() => expect(api.announceTest).toHaveBeenCalledWith({ title: "Kumpul di pos", body: "Bawa botol." }));
    expect(await screen.findByText("Tes terkirim ke 1 perangkat")).toBeTruthy();
    expect(api.announce).not.toHaveBeenCalled();
  });
});

describe("Moderasi Momen (K08)", () => {
  const NOW = "2027-01-05T10:16:00+07:00";

  it("puts photos and comments in one queue, what everyone still sees first", () => {
    withApi(fakeApi(), <Moderation migrated now={NOW} reported={moderationReported} hidden={moderationHidden} comments={moderationComments} />);
    expect(screen.getByRole("radio", { name: "Perlu ditinjau (4)" })).toBeTruthy();
    const names = screen.getAllByRole("article").map(card => card.getAttribute("aria-label"));
    expect(names[names.length - 1]).toBe("Foto dari Hana");
    expect(names).toContain(`Komentar dari ${moderationComments.reported[0].author}`);
    expect(screen.getByText(moderationComments.reported[0].body)).toBeTruthy();
    expect(screen.getByText("Hana · 09.40")).toBeTruthy();
    expect(screen.getByText("Saya ada di foto ini dan tidak setuju · 2")).toBeTruthy();
  });

  it("hides a photo with the reason that is tapped, and a note when one is written", async () => {
    const api = fakeApi();
    withApi(api, <Moderation migrated now={NOW} reported={moderationReported} hidden={moderationHidden} />);
    fireEvent.click(within(screen.getByRole("article", { name: "Foto dari Hana" })).getByRole("button", { name: "Sembunyikan" }));
    const ask = screen.getByRole("dialog", { name: "Sembunyikan foto ini?" });
    expect(api.moderate).not.toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole("button", { name: "Tulis catatan" }));
    fireEvent.change(within(ask).getByLabelText(/Catatan/), { target: { value: " Ada nomor kamar " } });
    fireEvent.click(within(ask).getByRole("button", { name: "Tidak pantas" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "Disembunyikan (2)" })).toBeTruthy());
    expect(api.moderate).toHaveBeenCalledWith(moderationReported[0].id, { action: "sembunyikan", from: "ditinjau", reason: "tidak_pantas", note: "Ada nomor kamar" });
    fireEvent.click(screen.getByRole("radio", { name: "Disembunyikan (2)" }));
    expect(screen.getByText(/^Disembunyikan · .+ · Tidak pantas · Ada nomor kamar$/)).toBeTruthy();
  });

  it("leaves a photo up in one tap, and the toast can hide it after all", async () => {
    const api = fakeApi();
    withApi(api, <Moderation migrated now={NOW} reported={moderationReported} hidden={[]} />);
    fireEvent.click(within(screen.getByRole("article", { name: "Foto dari Putri" })).getByRole("button", { name: "Biarkan tampil" }));
    await waitFor(() => expect(screen.getByText("Foto tetap tampil")).toBeTruthy());
    expect(api.moderate).toHaveBeenLastCalledWith(moderationReported[1].id, { action: "tampilkan", from: "tampil" });
    expect(screen.queryByRole("article", { name: "Foto dari Putri" })).toBeNull();
    const toast = screen.getByText("Foto tetap tampil").closest("div")!;
    fireEvent.click(within(toast).getByRole("button", { name: "Sembunyikan" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Sembunyikan foto ini?" })).getByRole("button", { name: "Sembunyikan tanpa alasan" }));
    await waitFor(() => expect(api.moderate).toHaveBeenLastCalledWith(moderationReported[1].id, { action: "sembunyikan", from: "tampil", reason: null, note: "" }));
  });

  it("decides on a comment through its own address", async () => {
    const api = fakeApi();
    const [comment] = moderationComments.reported;
    withApi(api, <Moderation migrated now={NOW} reported={[]} hidden={[]} comments={moderationComments} />);
    fireEvent.click(within(screen.getByRole("article", { name: `Komentar dari ${comment.author}` })).getByRole("button", { name: "Sembunyikan" }));
    const ask = screen.getByRole("dialog", { name: "Sembunyikan komentar ini?" });
    expect(within(ask).queryByRole("button", { name: "Ada yang keberatan" })).toBeNull();
    fireEvent.click(within(ask).getByRole("button", { name: "Spam" }));
    await waitFor(() => expect(screen.getByText("Komentar disembunyikan")).toBeTruthy());
    expect(api.moderateComment).toHaveBeenCalledWith(comment.id, { action: "sembunyikan", from: "tampil", reason: "spam", note: "" });
    expect(api.moderate).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "Perlu ditinjau (0)" })).toBeTruthy();
  });

  it("keeps the card and says why when another panitia was first", async () => {
    const api = fakeApi({ moderateComment: vi.fn(async () => { throw new PanitiaError("Komentar ini baru saja ditangani panitia lain. Daftar dimuat ulang.", 409); }) });
    withApi(api, <Moderation migrated now={NOW} reported={[]} hidden={[]} comments={moderationComments} />);
    fireEvent.click(screen.getByRole("button", { name: "Biarkan tampil" }));
    expect(await screen.findByText(/ditangani panitia lain/)).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(api.refresh).toHaveBeenCalled();
  });

  it("deletes only after a confirmation, and the hidden card says who hid it and why", async () => {
    const api = fakeApi();
    withApi(api, <Moderation migrated now={NOW} reported={[]} hidden={moderationHidden} tab="disembunyikan" />);
    expect(screen.getByText("Disembunyikan Dimas · 09.05 · Tidak pantas")).toBeTruthy();
    const opener = within(screen.getByRole("article", { name: "Foto dari Nina" })).getByRole("button", { name: "Hapus" });
    opener.focus();
    fireEvent.click(opener);
    // Batal: nothing happens, focus back on Hapus.
    fireEvent.click(within(screen.getByRole("dialog", { name: "Hapus foto ini?" })).getByRole("button", { name: "Batal" }));
    expect(api.moderate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
    fireEvent.click(opener);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Hapus foto ini?" })).getByRole("button", { name: "Hapus foto" }));
    await waitFor(() => expect(screen.getByText("Foto dihapus")).toBeTruthy());
    expect(api.moderate).toHaveBeenCalledWith(moderationHidden[0].id, { action: "hapus", from: "disembunyikan", reason: null, note: "" });
  });

  it("says every report is handled when the queue is empty", () => {
    withApi(fakeApi(), <Moderation migrated now={NOW} reported={[]} hidden={[]} />);
    expect(screen.getByText("Semua laporan sudah ditinjau.")).toBeTruthy();
  });
});

describe("Kelompok (K09)", () => {
  const board = groupsBoardSample();
  const draw = (api: PanitiaApi, data = board) => withApi(api, <GroupsPanitia {...data} />);
  const PERSON = (index: number) => kelompokPersonId(index);
  const row = (pattern: RegExp) => screen.getByRole("button", { name: pattern });
  const dialog = (name: string) => screen.getByRole("dialog", { name });
  /** The sheet of a kelompok, opened from the list. */
  const openGroup = (pattern: RegExp, name: string) => { fireEvent.click(row(pattern)); return dialog(name); };
  const ledGroup = (index: number) => sampleKelompok().map(group => group.number === 2 ? { ...group, members: group.members.map(member => ({ ...member, coordinator: member.employeeId === PERSON(index) })) } : group);

  it("lists the kelompok as FigCraft p02 does: number, name, who leads, how many, the sizes, and the people with none", () => {
    draw(fakeApi());
    expect(screen.getByText("6 kelompok · 60 peserta")).toBeTruthy();
    expect(screen.getByText("Ukuran 10")).toBeTruthy();
    expect(screen.getAllByText("Belum ada koordinator")).toHaveLength(6);
    expect(row(/Kelompok 2.*HAIKU.*10 orang/)).toBeTruthy();
    expect(screen.queryByText(/di luar 9 sampai 11/)).toBeNull();
    expect(row(/Belum punya kelompok.*4 orang/)).toBeTruthy();
  });

  it("warns, without blocking, when a kelompok has fewer than 9 or more than 11", () => {
    draw(fakeApi(), { ...board, groups: sampleKelompokVariant("ukuran") });
    expect(screen.getByText("Ukuran 8 sampai 12")).toBeTruthy();
    expect(screen.getByText("2 kelompok di luar 9 sampai 11 orang")).toBeTruthy();
  });

  it("finds a person across every kelompok and opens their kelompok, or offers a kelompok to someone with none", () => {
    draw(fakeApi());
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "oka" } });
    expect(screen.getByText("1 orang cocok dengan oka.")).toBeTruthy();
    fireEvent.click(row(/Oka/));
    expect(dialog("HAIKU")).toBeTruthy();
    cleanup();
    draw(fakeApi());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ulin" } });
    fireEvent.click(row(/Ulin/));
    expect(dialog("Masukkan Ulin")).toBeTruthy();
    cleanup();
    draw(fakeApi());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("Tidak ada yang cocok dengan zzz.")).toBeTruthy();
  });

  it("shows a kelompok with its koordinator and its people each with Pindahkan, and no way to rename it", () => {
    draw(fakeApi(), { ...board, groups: ledGroup(14) });
    const sheet = openGroup(/Kelompok 2.*HAIKU/, "HAIKU");
    expect(within(sheet).getAllByText("Kelompok 2").length).toBeGreaterThan(0);
    expect(within(sheet).getByRole("button", { name: "Atur koordinator" })).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: "Ganti nama" })).toBeNull();
    expect(within(sheet).getAllByRole("button", { name: /^Pindahkan / })).toHaveLength(10);
    expect(within(sheet).getAllByText("Koordinator")).toHaveLength(2);
  });

  it("sets and clears the koordinator from the kelompok's sheet", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.click(within(openGroup(/Kelompok 2.*HAIKU/, "HAIKU")).getByRole("button", { name: "Atur koordinator" }));
    const sheet = dialog("Koordinator HAIKU");
    const save = within(sheet).getByRole("button", { name: "Simpan koordinator" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(within(sheet).queryByRole("button", { name: "Kosongkan koordinator" })).toBeNull();
    fireEvent.click(within(sheet).getByRole("radio", { name: /Oka/ }));
    fireEvent.click(save);
    await waitFor(() => expect(api.setGroupCoordinator).toHaveBeenCalledWith(kelompokGroupId(2), PERSON(14)));
    expect(await screen.findByText("Oka jadi koordinator HAIKU")).toBeTruthy();
    cleanup();
    const again = fakeApi();
    draw(again, { ...board, groups: ledGroup(14) });
    expect(screen.getByText("Koordinator: Oka")).toBeTruthy();
    fireEvent.click(within(openGroup(/Kelompok 2.*HAIKU/, "HAIKU")).getByRole("button", { name: "Atur koordinator" }));
    fireEvent.click(within(dialog("Koordinator HAIKU")).getByRole("button", { name: "Kosongkan koordinator" }));
    await waitFor(() => expect(again.setGroupCoordinator).toHaveBeenCalledWith(kelompokGroupId(2), null));
    expect(await screen.findByText("Koordinator dikosongkan")).toBeTruthy();
  });

  it("moves one person: the sizes before and after, then a question, then a toast that can put it back (p06, p08, p09)", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.click(within(openGroup(/Kelompok 2.*HAIKU/, "HAIKU")).getByRole("button", { name: "Pindahkan Oka" }));
    const sheet = dialog("Pindahkan Oka");
    expect(within(sheet).getByText(/sekarang di HAIKU/)).toBeTruthy();
    const next = within(sheet).getByRole("button", { name: "Lanjut" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect(within(sheet).queryByRole("radio", { name: /HAIKU/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole("radio", { name: /CARBON.*Sekarang 10 orang.*jadi 11/ }));
    expect(within(sheet).getByText("HAIKU jadi 9 orang. CARBON jadi 11 orang. Keduanya masih di 9 sampai 11.")).toBeTruthy();
    fireEvent.click(next);
    const question = screen.getByRole("alertdialog", { name: "Pindahkan Oka?" });
    expect(within(question).getByText("Oka dari Kelompok 2 · HAIKU ke Kelompok 3 · CARBON.")).toBeTruthy();
    expect(api.moveGroupMembers).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole("button", { name: "Pindahkan" }));
    await waitFor(() => expect(api.moveGroupMembers).toHaveBeenCalledWith([{ employeeId: PERSON(14), toGroupId: kelompokGroupId(3) }]));
    expect(await screen.findByText("Dipindahkan. Oka sekarang di CARBON.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    await waitFor(() => expect(api.moveGroupMembers).toHaveBeenLastCalledWith([{ employeeId: PERSON(14), toGroupId: kelompokGroupId(2) }]));
    expect(await screen.findByText("Dibatalkan")).toBeTruthy();
  });

  it("offers Tukar dengan when a size would leave 9 to 11, shows the sizes that stay, and also moves without a swap", async () => {
    const api = fakeApi();
    draw(api, { ...board, groups: sampleKelompokVariant("ukuran") });
    fireEvent.click(within(openGroup(/Kelompok 3.*CARBON/, "CARBON")).getByRole("button", { name: "Pindahkan Utari" }));
    const sheet = dialog("Pindahkan Utari");
    // Kelompok 5 (ASTRA) has 12 already: Utari would make it 13, in amber.
    fireEvent.click(within(sheet).getByRole("radio", { name: /ASTRA.*jadi 13/ }));
    expect(within(sheet).getByText(/Kelompok 5 · ASTRA jadi 13 orang, di atas 11\. Tetap boleh disimpan\./)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Lanjut" }));
    const swap = dialog("Tukar dengan");
    expect(within(swap).getByText("Tukar dengan satu anggota supaya ukuran tetap.")).toBeTruthy();
    const go = within(swap).getByRole("button", { name: "Lanjut" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.click(within(swap).getByRole("radio", { name: /Olive/ }));
    expect(within(swap).getByText("CARBON tetap 10 orang. ASTRA tetap 12 orang.")).toBeTruthy();
    fireEvent.click(go);
    const question = screen.getByRole("alertdialog", { name: "Pindahkan Utari?" });
    expect(within(question).getByText(/Olive ikut pindah ke CARBON\./)).toBeTruthy();
    fireEvent.click(within(question).getByRole("button", { name: "Pindahkan" }));
    await waitFor(() => expect(api.moveGroupMembers).toHaveBeenCalledWith([{ employeeId: PERSON(20), toGroupId: kelompokGroupId(5) }, { employeeId: PERSON(40), toGroupId: kelompokGroupId(3) }]));
    expect(await screen.findByText("Ditukar. Utari sekarang di ASTRA, Olive di CARBON.")).toBeTruthy();
  });

  it("moves without a swap when asked, with the warning in the question (it never blocks)", async () => {
    const api = fakeApi();
    draw(api, { ...board, groups: sampleKelompokVariant("ukuran") });
    fireEvent.click(within(openGroup(/Kelompok 3.*CARBON/, "CARBON")).getByRole("button", { name: "Pindahkan Utari" }));
    fireEvent.click(within(dialog("Pindahkan Utari")).getByRole("radio", { name: /ASTRA/ }));
    fireEvent.click(within(dialog("Pindahkan Utari")).getByRole("button", { name: "Lanjut" }));
    fireEvent.click(within(dialog("Tukar dengan")).getByRole("button", { name: "Pindahkan tanpa tukar" }));
    const question = screen.getByRole("alertdialog", { name: "Pindahkan Utari?" });
    expect(within(question).getByText(/Kelompok 5 · ASTRA jadi 13 orang, di atas 11\. Tetap boleh disimpan\./)).toBeTruthy();
    fireEvent.click(within(question).getByRole("button", { name: "Pindahkan" }));
    await waitFor(() => expect(api.moveGroupMembers).toHaveBeenCalledWith([{ employeeId: PERSON(20), toGroupId: kelompokGroupId(5) }]));
  });

  it("says a koordinator who moves out leaves their kelompok without one, and Batalkan makes them koordinator again", async () => {
    const api = fakeApi();
    draw(api, { ...board, groups: ledGroup(14) });
    fireEvent.click(within(openGroup(/Kelompok 2.*HAIKU/, "HAIKU")).getByRole("button", { name: "Pindahkan Oka" }));
    fireEvent.click(within(dialog("Pindahkan Oka")).getByRole("radio", { name: /CARBON/ }));
    fireEvent.click(within(dialog("Pindahkan Oka")).getByRole("button", { name: "Lanjut" }));
    const question = screen.getByRole("alertdialog", { name: "Pindahkan Oka?" });
    expect(within(question).getByText(/Oka koordinator HAIKU\. Setelah pindah, kelompok itu belum punya koordinator\./)).toBeTruthy();
    fireEvent.click(within(question).getByRole("button", { name: "Pindahkan" }));
    fireEvent.click(await screen.findByRole("button", { name: "Batalkan" }));
    await waitFor(() => expect(api.setGroupCoordinator).toHaveBeenCalledWith(kelompokGroupId(2), PERSON(14)));
  });

  it("puts someone with no kelompok into one, and offers no Batalkan for it (nobody can be taken out of a kelompok)", async () => {
    const api = fakeApi();
    draw(api);
    fireEvent.click(row(/Belum punya kelompok.*4 orang/));
    const waiting = dialog("Belum punya kelompok");
    expect(within(waiting).getAllByRole("button", { name: /^Pilih kelompok untuk / })).toHaveLength(4);
    fireEvent.click(within(waiting).getByRole("button", { name: "Pilih kelompok untuk Ulin" }));
    const sheet = dialog("Masukkan Ulin");
    expect(within(sheet).getByText(/belum punya kelompok/)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("radio", { name: /HAIKU/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Lanjut" }));
    const question = screen.getByRole("alertdialog", { name: "Masukkan Ulin?" });
    fireEvent.click(within(question).getByRole("button", { name: "Masukkan" }));
    await waitFor(() => expect(api.moveGroupMembers).toHaveBeenCalledWith([{ employeeId: PERSON(60), toGroupId: kelompokGroupId(2) }]));
    expect(await screen.findByText("Ulin masuk ke HAIKU.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Batalkan" })).toBeNull();
  });

  it("keeps the sheet open with the server's words when saving fails, and offers Muat ulang when the kelompok changed meanwhile", async () => {
    const api = fakeApi({ moveGroupMembers: vi.fn(async () => { throw new PanitiaError("Kelompok tujuan tidak ditemukan. Muat ulang halaman.", 404); }) });
    draw(api);
    fireEvent.click(within(openGroup(/Kelompok 2.*HAIKU/, "HAIKU")).getByRole("button", { name: "Pindahkan Oka" }));
    const sheet = dialog("Pindahkan Oka");
    fireEvent.click(within(sheet).getByRole("radio", { name: /CARBON/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Lanjut" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Pindahkan Oka?" })).getByRole("button", { name: "Pindahkan" }));
    expect(await within(sheet).findByText("Kelompok tujuan tidak ditemukan. Muat ulang halaman.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Muat ulang" }));
    expect(api.refresh).toHaveBeenCalled();
  });

  it("says so when there are no kelompok yet, and when they are not set up", () => {
    draw(fakeApi(), groupsBoardSample("kosong"));
    expect(screen.getByRole("heading", { name: "Belum ada kelompok" })).toBeTruthy();
    cleanup();
    draw(fakeApi(), groupsBoardSample("belum"));
    expect(screen.getByText("Kelompok belum disiapkan")).toBeTruthy();
  });
});
