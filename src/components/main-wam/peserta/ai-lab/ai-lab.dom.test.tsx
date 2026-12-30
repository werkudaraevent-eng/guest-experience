import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AiLabAdmin } from "@/components/admin/wam-acara/ai-lab/AiLabAdmin";
import { ToastProvider } from "@/components/main-wam/ui";
import { LAB_HOURS, type LabFile, type LabView } from "@/lib/main-wam/ai-lab";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { AiLabScreen } from "./AiLabScreen";

/* AI Lab on a participant's phone, and where Admin collects the files. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/ai-lab" }));
const put = vi.hoisted(() => vi.fn(async () => 200));
vi.mock("@/components/pra-wam/photoUpload", () => ({ putFile: put, putProblem: (status: number) => (status === 200 ? null : "Penyimpanan menolak") }));
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); put.mockClear(); });

const FILE: LabFile = { id: "f1", name: "Presentasi.pptx", size: 2_097_152, by: "Rani", at: "2027-01-06T12:05:00+07:00" };
const view = (files: LabFile[] = [], over: Partial<LabView> = {}): LabView => ({ hours: LAB_HOURS, phase: "buka", storage: true, mine: { team: "Tim 1", files }, ...over });
const reply = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ ok: true, data }) }) as unknown as Response;
const show = (initial: LabView, props = {}) => render(<ToastProvider><main><AiLabScreen initial={initial} {...props} /></main></ToastProvider>);
const pick = (name: string) => fireEvent.change(screen.getByTestId("lab-file"), { target: { files: [new File(["x"], name)] } });

describe("AI Lab", () => {
  it("uploads a file and shows it", async () => {
    const mock = vi.fn(async (_url: string, init: RequestInit) => reply(init.method === "POST" ? { key: "k", uploadUrl: "https://simpan.contoh/k", token: "t" } : view([FILE])));
    vi.stubGlobal("fetch", mock);
    show(view());
    expect(screen.getByText("Belum ada file dari kelompokmu.")).toBeTruthy();
    pick("Presentasi.pptx");
    await waitFor(() => expect(screen.getByRole("link", { name: "Buka Presentasi.pptx" })).toBeTruthy());
    expect(mock.mock.calls.map(([, init]) => init.method)).toEqual(["POST", "PUT"]);
    expect(JSON.parse(mock.mock.calls[1][1].body as string)).toEqual({ name: "Presentasi.pptx", size: 1, key: "k", token: "t" });
    expect(put).toHaveBeenCalledOnce();
  });

  it("takes any kind of file, and refuses an empty one before anything is sent", async () => {
    const mock = vi.fn(async (_url: string, init: RequestInit) => reply(init.method === "POST" ? { key: "k", uploadUrl: "https://simpan.contoh/k", token: "t" } : view([FILE])));
    vi.stubGlobal("fetch", mock);
    show(view());
    expect(screen.getByTestId("lab-file").hasAttribute("accept")).toBe(false);
    fireEvent.change(screen.getByTestId("lab-file"), { target: { files: [new File([], "kosong.pdf")] } });
    expect(screen.getByText("File ini kosong.")).toBeTruthy();
    expect(mock).not.toHaveBeenCalled();
    pick("bahan tanpa akhiran");
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
  });

  it("asks before deleting", async () => {
    const mock = vi.fn(async () => reply(view()));
    vi.stubGlobal("fetch", mock);
    const { container } = show(view([FILE]));
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false } } });
    expect(violations.map(item => item.id)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Hapus Presentasi.pptx" }));
    expect(mock).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus file" }));
    await waitFor(() => expect(screen.getByText("Belum ada file dari kelompokmu.")).toBeTruthy());
  });

  it("only shows the files outside the hours, and only the description to who has no kelompok", () => {
    show(view([FILE], { phase: "tutup" }));
    expect(screen.getByRole("link", { name: "Buka Presentasi.pptx" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hapus|Tambah file/ })).toBeNull();
    cleanup();
    show(view([], { phase: "belum" }));
    expect(screen.getByText(/Unggah dibuka .*09\.30/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Unggah file" })).toBeNull();
    cleanup();
    show(view([], { mine: null }));
    expect(screen.getByText("Yang disiapkan")).toBeTruthy();
    expect(screen.queryByText(/^File /)).toBeNull();
    expect(mainWamScreen(mainWamPath.aiLab)).toMatchObject({ tab: "agenda", level: "detail", title: "AI Lab" });
  });
});

describe("Admin WAM 2026 → AI Lab", () => {
  const board = { hours: LAB_HOURS, phase: "buka" as const, storage: true, groups: [{ id: "g1", number: 1, name: "Tim 1", files: [FILE] }, { id: "g2", number: 2, name: "Tim 2", files: [] }] };

  it("sets the hours in Jakarta time and closes at once", async () => {
    const mock = vi.fn(async (_url: string, _init: RequestInit) => reply(board));
    vi.stubGlobal("fetch", mock);
    render(<AiLabAdmin initial={board} />);
    expect(screen.getByText("1 dari 2 kelompok sudah mengunggah")).toBeTruthy();
    expect((screen.getByLabelText("Tutup (WIB)") as HTMLInputElement).value).toBe("2027-01-06T14:00");
    fireEvent.change(screen.getByLabelText("Tutup (WIB)"), { target: { value: "2027-01-06T13:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan jam" }));
    await waitFor(() => expect(mock).toHaveBeenCalledOnce());
    expect(JSON.parse(mock.mock.calls[0][1].body as string)).toEqual({ open: LAB_HOURS.open, close: "2027-01-06T06:30:00.000Z" });
    await waitFor(() => expect((screen.getByRole("button", { name: "Tutup sekarang" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Tutup sekarang" }));
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(mock.mock.calls[1][1].body as string)).toEqual({ now: "tutup" });
  });

  it("links each file to its download", () => {
    render(<AiLabAdmin initial={board} preview />);
    expect(screen.getByRole("link", { name: "Unduh Presentasi.pptx" }).getAttribute("href")).toBe("/api/admin/wam2026/ai-lab/berkas?kelompok=g1&id=f1");
    expect(screen.getByText("Belum ada file.")).toBeTruthy();
  });
});
