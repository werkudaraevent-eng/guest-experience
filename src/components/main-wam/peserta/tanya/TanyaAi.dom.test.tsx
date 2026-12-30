// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/main-wam/i18n";
import { TANYA_STARTERS, type TanyaRole, type TanyaTurn } from "@/lib/main-wam/tanya";
import { mainWamApi } from "@/lib/routes";
import { TanyaSheet, type AnswerWith } from "./TanyaAi";

/* Tanya Moxy's sheet: Moxy greets, the role's starters, an answer next to Moxy's avatar, the last 2 turns, and nothing kept after closing. Fake data. */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function Harness({ role = "peserta", answerWith }: { role?: TanyaRole; answerWith?: AnswerWith }) {
  const [open, setOpen] = useState(true);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Buka lagi</button>
    <button type="button" onClick={() => setOpen(false)}>Tutup lembar</button>
    <TanyaSheet open={open} onClose={() => setOpen(false)} role={role} answerWith={answerWith} />
  </>;
}
const starter = (role: TanyaRole, index = 0) => t("id", TANYA_STARTERS[role][index]);
const field = () => screen.getByLabelText(t("id", "tanya.field"));
const send = () => screen.getByRole("button", { name: t("id", "tanya.send") }) as HTMLButtonElement;

describe("Tanya Moxy", () => {
  it("greets as Moxy and offers the starters of each role", () => {
    for (const role of ["peserta", "panitia", "bod", "navigator"] as const) {
      render(<Harness role={role} answerWith={async () => ({ answer: "x" })} />);
      expect(screen.getByText(/Halo, aku Moxy/)).toBeTruthy();
      for (const key of TANYA_STARTERS[role]) expect(screen.getByRole("button", { name: t("id", key) })).toBeTruthy();
      cleanup();
    }
    // A Navigator WAM is not offered points; a peserta is not offered the BOD's questions.
    expect(TANYA_STARTERS.navigator).not.toContain("tanya.start.points");
    expect(TANYA_STARTERS.peserta).not.toContain("tanya.start.attendance");
  });

  it("asks with a starter, shows Moxy's answer, then sends the last turns with a follow-up", async () => {
    const calls: { question: string; history: TanyaTurn[] }[] = [];
    const answerWith: AnswerWith = async (question, history) => { calls.push({ question, history }); return { answer: calls.length === 1 ? "Kumpul 05.30 di stasiun contoh." : "Pintu selatan." }; };
    render(<Harness answerWith={answerWith} />);
    fireEvent.click(screen.getByRole("button", { name: starter("peserta") }));
    expect(await screen.findByText("Kumpul 05.30 di stasiun contoh.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: starter("peserta", 1) })).toBeNull();
    fireEvent.change(field(), { target: { value: "Pintu mana?" } });
    fireEvent.click(send());
    expect(await screen.findByText("Pintu selatan.")).toBeTruthy();
    expect(calls[0]).toEqual({ question: starter("peserta"), history: [] });
    expect(calls[1]).toEqual({ question: "Pintu mana?", history: [{ role: "user", text: starter("peserta") }, { role: "assistant", text: "Kumpul 05.30 di stasiun contoh." }] });
  });

  it("keeps nothing after closing: reopening starts again from the greeting", async () => {
    render(<Harness answerWith={async () => ({ answer: "Meja 3." })} />);
    fireEvent.click(screen.getByRole("button", { name: starter("peserta", 2) }));
    await screen.findByText("Meja 3.");
    fireEvent.change(field(), { target: { value: "draf yang belum dikirim" } });
    fireEvent.click(screen.getByRole("button", { name: "Tutup lembar" }));
    fireEvent.click(screen.getByRole("button", { name: "Buka lagi" }));
    expect(screen.queryByText("Meja 3.")).toBeNull();
    expect((field() as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("button", { name: starter("peserta") })).toBeTruthy();
    expect(screen.getByText(t("id", "tanya.note"))).toBeTruthy();
  });

  it("will not send under 2 characters, and shows the server's sentence with a retry on failure", async () => {
    let fail = true;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      expect(url).toBe(mainWamApi.ask);
      return fail
        ? new Response(JSON.stringify({ ok: false, message: "Tanya Moxy sedang dimatikan panitia." }), { status: 503, headers: { "Content-Type": "application/json" } })
        : new Response(JSON.stringify({ ok: true, data: { answer: "Sudah bisa." }, message: "Jawaban siap." }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    render(<Harness />);
    fireEvent.change(field(), { target: { value: "a" } });
    expect(send().disabled).toBe(true);
    fireEvent.change(field(), { target: { value: "Kapan Awarding Night?" } });
    fireEvent.click(send());
    expect(await screen.findByText("Tanya Moxy sedang dimatikan panitia.")).toBeTruthy();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: t("id", "tanya.retry") }));
    await waitFor(() => expect(screen.getByText("Sudah bisa.")).toBeTruthy());
    expect(screen.queryByText("Tanya Moxy sedang dimatikan panitia.")).toBeNull();
  });
});
