import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { WELCOME_TEXT, type KirimanData } from "@/lib/main-wam/kiriman";
import type { WrappedVideoAdmin } from "@/lib/main-wam/wrapped";
import { KirimanAdmin } from "./KirimanAdmin";

/* Admin WAM 2026 → Kiriman spesial: the two cards, the edit sheet, a test to the penguji, and the open rate with a reminder. */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const data = (over: Partial<KirimanData["sends"][number]> = {}): KirimanData => ({
  migrated: true, reach: { penguji: 5, semua: 60 },
  sends: [
    { kind: "undangan", title: "Undanganmu sudah tiba", body: "Buka amplopmu di aplikasi WAM.", audience: "semua", sendAt: null, cardUntil: null, sentAt: null, sentCount: 0, testSentAt: null, opened: 0, unopened: 0, status: "draf", ...over },
    { kind: "wrapped", title: "WAM 2026 Wrapped-mu siap", body: "Empat hari di Kota Batu.", audience: "penguji", sendAt: null, cardUntil: null, sentAt: null, sentCount: 0, testSentAt: null, opened: 0, unopened: 0, status: "draf" },
  ],
});

describe("Kiriman spesial (admin)", () => {
  it("shows both kiriman with their audience and sends a test to the penguji", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ data: data({ testSentAt: "2027-01-07T07:00:00.000Z" }), message: "Uji coba terkirim ke 5 penguji." }), { status: 200 }));
    render(<KirimanAdmin initial={data()} />);
    expect(screen.getByRole("heading", { name: "Undangan Awarding Night" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "WAM 2026 Wrapped" })).toBeTruthy();
    expect(screen.getByText("Semua peserta (60 orang)")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Kirim ke penguji" })[0]);
    await waitFor(() => expect(screen.getByText("Uji coba terkirim ke 5 penguji.")).toBeTruthy());
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ action: "uji", kind: "undangan" });
  });

  it("after the send: how many opened, and a reminder for the rest", () => {
    render(<KirimanAdmin initial={data({ sentAt: "2027-01-07T08:00:00.000Z", sentCount: 57, opened: 41, unopened: 16, status: "terkirim" })} />);
    expect(screen.getByText("Dibuka 41 dari 57 penerima")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ingatkan 16 orang" })).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: "Kirim sekarang" })).toHaveLength(1);
  });

  it("the edit sheet saves the schedule in Jakarta time", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ data: data(), message: "Jadwal kiriman tersimpan." }), { status: 200 }));
    render(<KirimanAdmin initial={data()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Ubah kiriman" })[0]);
    fireEvent.click(screen.getByLabelText("Jadwalkan"));
    fireEvent.change(screen.getByLabelText("Waktu kirim (WIB)"), { target: { value: "2027-01-07T15:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan jadwal" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ action: "simpan", kind: "undangan", audience: "semua", sendAt: "2027-01-07T08:00:00.000Z" });
  });

  it("before the migration: says it waits", () => {
    render(<KirimanAdmin initial={{ migrated: false, sends: [], reach: { penguji: 0, semua: 0 } }} />);
    expect(screen.getByText("Menunggu pembaruan sistem")).toBeTruthy();
  });
});

/* Kartu selamat datang di kamar: its text, the interns, and before its migration. */
const kamar = (over: Partial<KirimanData["sends"][number]> = {}): KirimanData => ({
  ...data(), internReach: { penguji: 1, semua: 10 },
  sends: [{ ...data().sends[0], kind: "kamar", title: "{nama}, selamat datang di kamarmu", body: "Ada kartu kecil untukmu.", audience: "semua", card: WELCOME_TEXT, interns: false, ...over }, ...data().sends],
});

describe("Kartu selamat datang di kamar (admin)", () => {
  it("saves the card's words and the interns, showing the card as it is written", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ data: kamar(), message: "Kiriman tersimpan." }), { status: 200 }));
    render(<KirimanAdmin initial={kamar()} />);
    expect(screen.getByRole("heading", { name: "Kartu selamat datang di kamar" })).toBeTruthy();
    expect(screen.getByText("Rani, selamat datang di kamarmu")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Ubah kiriman" })[0]);
    fireEvent.change(screen.getByLabelText("Tentang cemilan"), { target: { value: "Ada buah segar untukmu." } });
    expect(within(screen.getByRole("group", { name: /Pratinjau kartu/ })).getByText("Ada buah segar untukmu.")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Intern juga menerima kartu ini"));
    expect(screen.getByLabelText("Semua peserta (70)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toMatchObject({ action: "simpan", kind: "kamar", interns: true, card: { ...WELCOME_TEXT, snack: "Ada buah segar untukmu." } });
  });

  it("the other kiriman have no card text or interns to set", () => {
    render(<KirimanAdmin initial={kamar()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Ubah kiriman" })[1]);
    expect(screen.queryByLabelText("Tentang cemilan")).toBeNull();
    expect(screen.queryByLabelText("Intern juga menerima kartu ini")).toBeNull();
  });

  it("before its migration: the card says it waits, and the others still work", () => {
    render(<KirimanAdmin initial={kamar({ waiting: true, title: "", body: "" })} />);
    expect(screen.getByText(/Menunggu pembaruan sistem/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Kirim sekarang" })).toHaveLength(2);
  });
});

/* Video penutup BOD in the Wrapped card: upload, see, replace, remove. */
const noVideo: WrappedVideoAdmin = { storage: true, video: null, poster: null };
const withVideo: WrappedVideoAdmin = {
  storage: true, poster: null,
  video: { mime: "video/mp4", size: 52_428_800, name: "pesan-bod.mp4", version: "1767225600000", uploadedAt: "2027-01-08T10:00:00.000Z", src: "/api/wam/acara/kiriman/video/video?v=1767225600000" },
};
const ok = (body: unknown, message = "") => new Response(JSON.stringify({ ok: true, data: body, message }), { status: 200, headers: { "content-type": "application/json" } });

describe("Video penutup BOD (admin)", () => {
  it("before an upload: says none is there, and refuses a file that is not MP4 or WebM without calling the server", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch");
    render(<KirimanAdmin initial={{ ...data(), video: noVideo }} />);
    expect(screen.getByRole("heading", { name: "Video penutup BOD" })).toBeTruthy();
    expect(screen.getByText("Belum ada video")).toBeTruthy();
    const input = screen.getByLabelText("Unggah video penutup BOD");
    fireEvent.change(input, { target: { files: [new File(["x"], "pesan.mov", { type: "video/quicktime" })] } });
    await waitFor(() => expect(screen.getByText("Pilih video MP4 atau WebM.")).toBeTruthy());
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("uploads in three steps (agree, put to storage, confirm) and then shows the file", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(ok({ key: "main-wam/wrapped/video-0b6f8f9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b.mp4", uploadUrl: "https://storage.example/put", token: `1767225600.${"a".repeat(64)}` }))
      .mockResolvedValueOnce(ok(withVideo, "Video penutup terpasang."));
    const puts: string[] = [];
    class FakeXhr {
      upload = { onprogress: null as null | ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) };
      status = 200; onload: null | (() => void) = null; onerror: null | (() => void) = null;
      open(method: string, url: string) { puts.push(`${method} ${url}`); }
      setRequestHeader() { /* signed type */ }
      send() { this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 }); setTimeout(() => this.onload?.(), 0); }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    render(<KirimanAdmin initial={{ ...data(), video: noVideo }} />);
    fireEvent.change(screen.getByLabelText("Unggah video penutup BOD"), { target: { files: [new File(["isi"], "pesan-bod.mp4", { type: "video/mp4" })] } });
    await waitFor(() => expect(screen.getByText("Video penutup terpasang.")).toBeTruthy());
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ part: "video", mime: "video/mp4", size: 3, name: "pesan-bod.mp4" });
    expect(puts).toEqual(["PUT https://storage.example/put"]);
    expect(String(fetcher.mock.calls[1][0])).toBe("/api/admin/wam2026/kiriman/video/simpan");
    expect(screen.getByText("pesan-bod.mp4")).toBeTruthy();
    expect(screen.getByLabelText("Pratinjau video penutup BOD").getAttribute("src")).toBe(withVideo.video!.src);
    vi.unstubAllGlobals();
  });

  it("shows what is uploaded and removes it after a confirm", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(noVideo, "Video penutup dihapus."));
    render(<KirimanAdmin initial={{ ...data(), video: withVideo }} />);
    expect(screen.getByText("pesan-bod.mp4")).toBeTruthy();
    expect(screen.getByText(/^50 MB · MP4 · diunggah/)).toBeTruthy();
    expect(screen.getByLabelText("Ganti video penutup BOD")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus video" }));
    const dialog = await screen.findByRole("dialog");
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus video" }));
    await waitFor(() => expect(screen.getByText("Video penutup dihapus.")).toBeTruthy());
    expect(String(fetcher.mock.calls[0][0])).toBe("/api/admin/wam2026/kiriman/video/video");
    expect(fetcher.mock.calls[0][1]?.method).toBe("DELETE");
    expect(screen.getByText("Belum ada video")).toBeTruthy();
  });

  it("without storage the upload is off and says why", () => {
    render(<KirimanAdmin initial={{ ...data(), video: { storage: false, video: null, poster: null } }} />);
    expect(screen.getByText(/Penyimpanan berkas belum disiapkan/)).toBeTruthy();
    expect((screen.getByLabelText("Unggah video penutup BOD") as HTMLInputElement).disabled).toBe(true);
  });

  it("the invitation has its own video, without a cover, removed at its own address", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(noVideo, "Video undangan dihapus."));
    render(<KirimanAdmin initial={{ ...data(), video: noVideo, invitationVideo: { ...withVideo, video: { ...withVideo.video!, name: "undangan.mp4" } } }} />);
    const slot = screen.getByRole("region", { name: "Video pembuka undangan" });
    expect(within(slot).getByText("undangan.mp4")).toBeTruthy();
    expect(within(slot).queryByText(/sampul/i)).toBeNull();
    fireEvent.click(within(slot).getByRole("button", { name: "Hapus video" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Hapus video" }));
    await waitFor(() => expect(screen.getByText("Video undangan dihapus.")).toBeTruthy());
    expect(String(fetcher.mock.calls[0][0])).toBe("/api/admin/wam2026/kiriman/video/video?slot=undangan");
  });
});
