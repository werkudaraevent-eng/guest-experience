import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { VoteTvScreen, type VoteTvData } from "./VoteTvScreen";

/* Layar TV Vote di tiga tahap: suara masuk dan hitung mundur, menghitung, lalu tiga juara tanpa angka nilai. */

beforeAll(() => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const DATA: VoteTvData = {
  kind: "Vote umum",
  title: "Kostum terbaik",
  description: "Pilih kostum paling kreatif.",
  session: { index: 1, total: 3 },
  optionNoun: "tim",
  options: ["SATU", "DUA", "TIGA", "EMPAT"].map((name, i) => ({ id: `o${i}`, name: `Tim ${name}`, group: i + 1 })),
  voters: 41,
  totalVoters: 60,
  teams: [{ number: 1, name: "SATU", voted: 8, members: 10 }, { number: 2, name: "DUA", voted: 7, members: 10 }],
  bod: { done: 2, total: 3 },
  secondsLeft: 252,
  closedAt: "20.41",
  winners: ["o2", "o0", "o3"],
};

describe("VoteTvScreen", () => {
  it("buka: Langsung, hitung mundur, suara masuk dan partisipasi per tim", () => {
    render(<VoteTvScreen tahap="buka" data={DATA} live={false} />);
    expect(screen.getByRole("heading", { level: 1, name: "Kostum terbaik" })).toBeTruthy();
    expect(screen.getByText("Langsung")).toBeTruthy();
    expect(screen.getByText("04:12")).toBeTruthy();
    expect(screen.getByText("Suara masuk")).toBeTruthy();
    expect(screen.getByText("41")).toBeTruthy();
    expect(screen.getByText("dari 60 pemilih")).toBeTruthy();
    expect(screen.getByText("8/10")).toBeTruthy();
    expect(screen.getByText("2 dari 3 sudah menilai")).toBeTruthy();
    expect(screen.getAllByRole("listitem").length).toBe(DATA.options.length + DATA.teams.length);
    expect(screen.queryByText(/Juara/)).toBeNull();
  });

  it("tutup: suara akhir dan menghitung, tanpa hitung mundur", () => {
    render(<VoteTvScreen tahap="tutup" data={{ ...DATA, voters: 56, bod: { done: 3, total: 3 } }} live={false} />);
    expect(screen.getByText("Ditutup")).toBeTruthy();
    expect(screen.getByText("20.41")).toBeTruthy();
    expect(screen.getByText("Suara akhir")).toBeTruthy();
    expect(screen.getByText("Menghitung suara")).toBeTruthy();
    expect(screen.getByText("3 dari 3 sudah menilai")).toBeTruthy();
    expect(screen.queryByText("Langsung")).toBeNull();
    expect(screen.queryByText("Sisa waktu")).toBeNull();
  });

  it("hasil: Juara 1, 2 dan 3 sesuai urutan, tanpa angka nilai", () => {
    const { container } = render(<VoteTvScreen tahap="hasil" data={{ ...DATA, voters: 56 }} live={false} />);
    const places = [...container.querySelectorAll("article")].map(card => card.textContent ?? "");
    expect(places[0]).toContain("Juara 1");
    expect(places[0]).toContain("Tim TIGA");
    expect(places[1]).toContain("Juara 2");
    expect(places[1]).toContain("Tim SATU");
    expect(places[2]).toContain("Juara 3");
    expect(places[2]).toContain("Tim EMPAT");
    expect(container.textContent).not.toMatch(/\d[.,]\d/);
    expect(screen.queryByText("Suara masuk")).toBeNull();
  });
});
