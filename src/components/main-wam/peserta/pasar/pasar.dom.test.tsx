import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ToastProvider } from "@/components/main-wam/ui";
import type { PasarAnswers, PasarSheet } from "@/lib/main-wam/pasar";
import { closedToNavigator } from "@/lib/main-wam/navigator-pages";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { PasarScreen } from "./PasarScreen";

/* The Pasar Loop + AI Lab on a participant's phone. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn() }), usePathname: () => "/wam2026/pasar" }));
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const sheet = (answers: PasarAnswers = {}): PasarSheet => ({ group: { number: 1, name: "Tim 1" }, answers });
const reply = (status: number, body: object) => ({ ok: status < 400, status, json: async () => ({ ok: status < 400, ...body }) }) as unknown as Response;
const show = (initial: PasarSheet | null, props = {}) => render(<ToastProvider><main><PasarScreen initial={initial} {...props} /></main></ToastProvider>);
const FIRST = "Produk apa yang kalian pilih, dan kenapa?";
const type = (text: string) => fireEvent.change(within(screen.getByRole("dialog")).getByRole("textbox"), { target: { value: text } });
const save = () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Simpan" }));

describe("The Pasar Loop + AI Lab", () => {
  it("opens on the guide and leads to the worksheet", async () => {
    const { container } = show(sheet({ "01": { text: "Keripik", at: "a" } }));
    expect(screen.getByText("Yang dianalisis")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Isi worksheet" }));
    expect(screen.getByRole("progressbar", { name: "1 dari 12 terisi" })).toBeTruthy();
    expect(screen.getAllByText("Belum diisi")).toHaveLength(11);
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false } } });
    expect(violations.map(item => item.id)).toEqual([]);
  });

  it("saves one answer and shows it", async () => {
    const mock = vi.fn(async () => reply(200, { data: { sheet: sheet({ "01": { text: "Sambal", at: "b" } }) } }));
    vi.stubGlobal("fetch", mock);
    show(sheet(), { start: "worksheet" });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(FIRST.replace("?", "\\?")) }));
    type("Sambal");
    save();
    await waitFor(() => expect(screen.getByText("1 dari 12 terisi")).toBeTruthy());
    expect(JSON.parse((mock.mock.calls as unknown as [string, RequestInit][])[0][1].body as string)).toEqual({ question: "01", text: "Sambal", seen: null });
    expect(screen.getByText("Sambal")).toBeTruthy();
  });

  it("keeps what was typed when the sheet closes or a save fails, and shows a member's newer answer first", async () => {
    const mock = vi.fn(async (_url: string, init: RequestInit) => (init.method === "PUT" ? reply(409, { message: "Anggota lain baru saja mengubah jawaban ini." }) : reply(200, { data: { sheet: sheet({ "01": { text: "Madu", at: "c" } }) } })));
    vi.stubGlobal("fetch", mock);
    show(sheet(), { start: "worksheet" });
    const open = () => fireEvent.click(screen.getByRole("button", { name: new RegExp(FIRST.replace("?", "\\?")) }));
    open();
    type("Sambal");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tutup" }));
    await waitFor(() => expect(screen.getByText("Belum disimpan")).toBeTruthy());
    open();
    save();
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByText("Madu")).toBeTruthy());
    expect((within(screen.getByRole("dialog")).getByRole("textbox") as HTMLTextAreaElement).value).toBe("Sambal");
    save();
    await waitFor(() => expect(mock.mock.calls.filter(([, init]) => init.method === "PUT")).toHaveLength(2));
    expect(JSON.parse(mock.mock.calls.filter(([, init]) => init.method === "PUT")[1][1].body as string).seen).toBe("c");
  });

  it("is only the guide without a worksheet, and tells Panitia WAM when it is still hidden", () => {
    show(null, { hidden: true });
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: "Isi worksheet" })).toBeNull();
    expect(screen.getByText(/Baru Panitia WAM/)).toBeTruthy();
    expect(mainWamScreen(mainWamPath.pasar)).toMatchObject({ tab: "agenda", level: "detail", title: "The Pasar Loop + AI Lab" });
    expect(closedToNavigator(mainWamPath.pasar)).toBe(false);
  });
});
