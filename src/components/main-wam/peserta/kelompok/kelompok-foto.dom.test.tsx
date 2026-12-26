import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { KelompokScreen, type KelompokView } from "./KelompokScreen";

/* Foto kelompok in Kelompokku: the photo or the name in its frame, what is left, used up, waiting; the sheet's preview, success and the 409 refusal. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/saya/kelompok" }));
vi.mock("@/components/main-wam/theme/font", () => ({ mainWamFontVars: "" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
// The canvas and storage steps need a real browser: the photo is "ready" at once, and the upload only calls the server's two steps.
vi.mock("./fotoUnggah", () => ({
  prepareTeamPhoto: async () => new Blob(["x"], { type: "image/jpeg" }),
  uploadTeamPhoto: async (blob: Blob, start: (size: number) => Promise<{ key: string; token: string }>, confirm: (body: unknown) => Promise<unknown>, onProgress: (share: number) => void) => {
    const ticket = await start(blob.size);
    onProgress(0.5);
    return confirm({ key: ticket.key, token: ticket.token, size: blob.size });
  },
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => undefined;
});
let answers: { status: number; body: unknown }[] = [];
beforeEach(() => {
  answers = [];
  vi.stubGlobal("fetch", vi.fn(async () => {
    const next = answers.shift() ?? { status: 500, body: { ok: false, message: "Terjadi kesalahan." } };
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { "content-type": "application/json" } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const view = (photo: Partial<TeamPhotoView> = {}): TeamPhotoView => ({ url: null, changes: 0, left: 2, ready: true, ...photo });
const team = (photo?: TeamPhotoView): KelompokView => ({
  number: 3, name: "CARBON", meId: "b", photo,
  members: [{ id: "a", name: "Rani Contoh", department: "Keuangan" }, { id: "b", name: "Bima Contoh", department: "Pemasaran" }],
});

describe("Foto kelompok in Kelompokku", () => {
  it("draws the team's standard picture without a photo, says that it is one, and offers 2 changes", () => {
    render(<KelompokScreen group={team(view())} />);
    const card = screen.getByRole("region", { name: "CARBON" });
    expect(within(card).getByRole("img", { name: "Gambar standar kelompok CARBON" }).getAttribute("src")).toBe("/wam/tim/carbon-lebar.webp");
    expect(within(card).getByText("Gambar standar, sampai tim memasang fotonya")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pasang foto kelompok" })).toBeTruthy();
    expect(screen.getByText("Sisa 2 kali")).toBeTruthy();
  });

  it("shows the photo and the change button with 1 left", () => {
    render(<KelompokScreen group={team(view({ url: "/api/wam/acara/kelompok/foto/g?v=1", changes: 1, left: 1 }))} />);
    expect(screen.getByRole("img", { name: "Foto kelompok CARBON" }).getAttribute("src")).toBe("/api/wam/acara/kelompok/foto/g?v=1");
    expect(screen.getByRole("button", { name: "Ganti foto kelompok" })).toBeTruthy();
    expect(screen.getByText("Sisa 1 kali")).toBeTruthy();
  });

  it("says plainly when the 2 changes are used, without a button", () => {
    render(<KelompokScreen group={team(view({ url: "/x", changes: 2, left: 0 }))} />);
    expect(screen.queryByRole("button", { name: /foto kelompok/ })).toBeNull();
    expect(screen.getByText("Sudah 2 kali, hubungi panitia")).toBeTruthy();
  });

  it("says the feature waits before the migration", () => {
    render(<KelompokScreen group={team(view({ ready: false }))} />);
    expect(screen.queryByRole("button", { name: /foto kelompok/ })).toBeNull();
    expect(screen.getByText("Foto kelompok menunggu pembaruan sistem.")).toBeTruthy();
  });

  it("has no photo frame for Mode demo's sample", () => {
    render(<KelompokScreen group={{ ...team(), sample: true }} />);
    expect(screen.queryByRole("img", { name: "Belum ada foto kelompok" })).toBeNull();
    expect(screen.queryByText(/Sisa/)).toBeNull();
  });

  async function pickAPhoto() {
    fireEvent.click(screen.getByRole("button", { name: "Pasang foto kelompok" }));
    const sheet = await screen.findByRole("dialog", { name: "Foto kelompok" });
    const input = sheet.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "tim.jpg", { type: "image/jpeg" })] } });
    await within(sheet).findByRole("img", { name: "Pratinjau foto kelompok" });
    return sheet;
  }

  it("previews the picked photo, uploads it, and shows it with 1 left", async () => {
    render(<KelompokScreen group={team(view())} />);
    const sheet = await pickAPhoto();
    answers = [
      { status: 200, body: { ok: true, data: { key: "k", uploadUrl: "https://r2.example/up", token: "t" } } },
      { status: 200, body: { ok: true, data: view({ url: "/api/wam/acara/kelompok/foto/g?v=2", changes: 1, left: 1 }), message: "Foto kelompok terpasang" } },
    ];
    fireEvent.click(within(sheet).getByRole("button", { name: "Pakai foto ini" }));
    await waitFor(() => expect(screen.getByText("Sisa 1 kali")).toBeTruthy());
    expect(screen.getByRole("img", { name: "Foto kelompok CARBON" }).getAttribute("src")).toBe("/api/wam/acara/kelompok/foto/g?v=2");
  });

  it("keeps the 409 refusal in the sheet, in plain words", async () => {
    render(<KelompokScreen group={team(view({ changes: 1, left: 1 }))} />);
    const sheet = await pickAPhoto();
    expect(within(sheet).getByText("Ini kesempatan terakhir kelompokmu. Pilih foto yang paling kalian suka.")).toBeTruthy();
    answers = [{ status: 409, body: { ok: false, message: "Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya." } }];
    fireEvent.click(within(sheet).getByRole("button", { name: "Pakai foto ini" }));
    expect((await within(sheet).findByRole("alert")).textContent).toBe("Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya.");
  });
});
