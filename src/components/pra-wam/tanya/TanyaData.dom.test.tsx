// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askStarters } from "@/lib/pra-wam/tanya";
import { TanyaData } from "./TanyaData";

let bodies: { question: string; history: { role: string; text: string }[] }[] = [];
const reply = (steps: (object | "fail")[]) => {
  let at = 0;
  return vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(init.body as string));
    const step = steps[Math.min(at++, steps.length - 1)];
    if (step === "fail") return new Response(JSON.stringify({ ok: false, message: "Belum ada penyedia AI yang siap." }), { status: 503, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ ok: true, data: step, message: "Jawaban siap." }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
};
beforeEach(() => { bodies = []; Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const type = (text: string) => fireEvent.change(screen.getByLabelText("Pertanyaan tentang data WAM"), { target: { value: text } });
const sendButton = () => screen.getByRole("button", { name: "Kirim pertanyaan" }) as HTMLButtonElement;

describe("Tanya data", () => {
  it("starts from questions to tap, sends one, and shows the answer with where it came from", async () => {
    vi.stubGlobal("fetch", reply([{ answer: "Dua belas orang hadir.", sources: ["Ringkasan WAM", "Daftar hadir sesi"] }]));
    render(<TanyaData />);
    expect(screen.getAllByRole("button").filter(button => askStarters.includes(button.textContent as never))).toHaveLength(askStarters.length);
    fireEvent.click(screen.getByRole("button", { name: askStarters[0] }));
    expect(await screen.findByText("Dua belas orang hadir.")).toBeTruthy();
    expect(bodies).toEqual([{ question: askStarters[0], history: [] }]);
    const sources = screen.getByRole("list", { name: "Sumber data" });
    expect(sources.textContent).toContain("Ringkasan WAM");
    expect(sources.textContent).toContain("Daftar hadir sesi");
    expect(screen.queryByText(askStarters[1])).toBeNull();
  });

  it("carries the earlier turns with the next question and says so when no data was used", async () => {
    vi.stubGlobal("fetch", reply([{ answer: "Dua belas.", sources: ["Ringkasan WAM"] }, { answer: "Datanya tidak ada di WAM.", sources: [] }]));
    render(<TanyaData />);
    type("Berapa yang hadir?");
    fireEvent.click(sendButton());
    await screen.findByText("Dua belas.");
    type("Siapa pemenang Piala Dunia?");
    fireEvent.click(sendButton());
    await screen.findByText("Datanya tidak ada di WAM.");
    expect(bodies[1]).toEqual({ question: "Siapa pemenang Piala Dunia?", history: [{ role: "user", text: "Berapa yang hadir?" }, { role: "assistant", text: "Dua belas." }] });
    expect(screen.getByText(/Tanpa sumber data/)).toBeTruthy();
  });

  it("sends with Enter, keeps Shift+Enter for a new line, and will not send an empty question", async () => {
    vi.stubGlobal("fetch", reply([{ answer: "Siap.", sources: [] }]));
    render(<TanyaData />);
    expect(sendButton().disabled).toBe(true);
    const field = screen.getByLabelText("Pertanyaan tentang data WAM");
    type("Halo WAM");
    fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
    expect(bodies).toHaveLength(0);
    fireEvent.keyDown(field, { key: "Enter" });
    await screen.findByText("Siap.");
    expect(bodies).toHaveLength(1);
    expect((field as HTMLTextAreaElement).value).toBe("");
  });

  it("shows a failure in words with a retry that asks again, then clears with Percakapan baru", async () => {
    vi.stubGlobal("fetch", reply(["fail", { answer: "Sekarang bisa.", sources: ["Ringkasan WAM"] }]));
    render(<TanyaData />);
    type("Berapa yang hadir?");
    fireEvent.click(sendButton());
    expect((await screen.findByRole("alert")).textContent).toContain("Belum ada penyedia AI yang siap.");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await screen.findByText("Sekarang bisa.");
    expect(bodies.map(body => body.question)).toEqual(["Berapa yang hadir?", "Berapa yang hadir?"]);
    expect(bodies[1].history).toEqual([]);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Percakapan baru" }));
    await waitFor(() => expect(screen.getByRole("button", { name: askStarters[0] })).toBeTruthy());
    expect(screen.queryByText("Sekarang bisa.")).toBeNull();
  });

  it("does not carry a failed question into the next one", async () => {
    vi.stubGlobal("fetch", reply(["fail", { answer: "Siap.", sources: [] }]));
    render(<TanyaData />);
    type("Pertanyaan pertama");
    fireEvent.click(sendButton());
    await screen.findByRole("alert");
    type("Pertanyaan kedua");
    fireEvent.click(sendButton());
    await screen.findByText("Siap.");
    expect(bodies[1]).toEqual({ question: "Pertanyaan kedua", history: [] });
    expect(screen.queryByText("Pertanyaan pertama")).toBeNull();
  });
});
