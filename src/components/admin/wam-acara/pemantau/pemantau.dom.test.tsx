import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { partsOf, type ContentRow, type PemantauData, type PersonDetail } from "@/lib/main-wam/admin/pemantau";
import { PemantauAdmin } from "./PemantauAdmin";

/* Admin WAM 2026 → Pemantau: the two tables, one person's points, and what is said when something is missing. */

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const content = (key: string, extra: Partial<ContentRow> = {}): ContentRow => ({ key, kind: "timeline", personId: "p1", person: "Contoh Satu", groupId: "g1", group: "OPUS", title: "", text: "Hari pertama", at: "2027-01-06T10:00:00+07:00", state: "tampil", photo: false, points: 20, ...extra });
const kinds = { misi: 60, momen: 20 };
const data: PemantauData = {
  at: "2027-01-06T20:15:00+07:00", groups: [{ id: "g1", name: "OPUS" }], missing: [],
  people: [
    { id: "p2", name: "Contoh Dua", department: "Contoh Dept", groupId: null, group: null, total: 0, parts: partsOf(undefined), content: 1, lastAt: null },
    { id: "p1", name: "Contoh Satu", department: "Contoh Dept", groupId: "g1", group: "OPUS", total: 80, parts: partsOf({ points: 80, missions: 1, misiPoints: 60, groupShare: 0, kinds }), content: 2, lastAt: "2027-01-06T10:00:00+07:00" },
  ],
  content: [content("foto:1"), content("bns:1", { kind: "bns", title: "Contoh kotak", text: "", team: true, points: 80 }), content("komentar:1", { kind: "komentar", personId: "p2", person: "Contoh Dua", groupId: null, group: null, text: "Keren", state: "disembunyikan", points: null, on: "foto:1" })],
};
const detail: PersonDetail = { total: 80, games: [], lines: [{ id: "a", at: "2027-01-06T09:00:00+07:00", source: "Misi mandiri", detail: "Contoh mandiri", points: 60, photoKey: null }, { id: "b", at: "2027-01-06T10:00:00+07:00", source: "Timeline", detail: "Hari pertama", points: 20, photoKey: null }] };
const bodyRows = (name: string) => within(screen.getByRole("table", { name })).getAllByRole("row").slice(1);
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

describe("Pemantau", () => {
  it("lists people from the most points, sorts by a column, and finds one by name", () => {
    render(<PemantauAdmin initial={data} sample={() => detail} />);
    expect(bodyRows("Poin peserta").map(row => within(row).getByRole("rowheader").textContent)).toEqual(["Contoh SatuContoh Dept", "Contoh DuaContoh Dept"]);
    fireEvent.click(screen.getByRole("button", { name: "Peserta" }));
    expect(screen.getByRole("columnheader", { name: "Peserta" }).getAttribute("aria-sort")).toBe("ascending");
    expect(bodyRows("Poin peserta")[0].textContent).toContain("Contoh Dua");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "satu" } });
    expect(bodyRows("Poin peserta")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tidak ada" } });
    expect(screen.getByText(/Tidak ada peserta yang cocok/)).toBeTruthy();
  });

  it("opens one person: every point with its total, team points apart, and their content", () => {
    render(<PemantauAdmin initial={data} sample={() => detail} />);
    fireEvent.click(screen.getByRole("button", { name: "Contoh Satu" }));
    const sheet = within(screen.getByRole("dialog", { name: "Contoh Satu" }));
    const own = sheet.getByRole("table", { name: "Rincian poin pribadi" });
    expect(own.textContent).toContain("Contoh mandiri+60");
    expect(own.textContent).toContain("Total poin pribadi80");
    expect(sheet.getByRole("table", { name: "Poin untuk tim" }).textContent).toContain("Contoh kotak, sah+80");
    fireEvent.click(sheet.getByRole("button", { name: "Konten (2)" }));
    expect(within(sheet.getByRole("table", { name: "Konten" })).getAllByRole("row")).toHaveLength(3);
  });

  it("lists all content and filters it by kind", () => {
    render(<PemantauAdmin initial={data} sample={() => detail} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    expect(bodyRows("Konten")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /^Komentar/ }));
    expect(bodyRows("Konten")).toHaveLength(1);
    expect(bodyRows("Konten")[0].textContent).toContain("Per hari");
    expect(bodyRows("Konten")[0].textContent).toContain("Disembunyikan");
  });

  it("opens a post with its comments, and hides it after asking once", async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") { calls.push({ url, body: JSON.parse(String(init.body)) }); return Response.json({ ok: true, data: null }); }
      return Response.json({ ok: true, data: { ...data, content: data.content.map(row => (row.key === "foto:1" ? { ...row, state: "disembunyikan", hidden: { by: "Contoh Panitia", at: "2027-01-06T20:20:00+07:00", reason: "Data pribadi" } } : row)) } });
    }));
    render(<PemantauAdmin initial={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    fireEvent.click(screen.getByRole("button", { name: "Hari pertama" }));
    const sheet = within(screen.getByRole("dialog", { name: "Timeline Contoh Satu" }));
    expect(sheet.getByText("Komentar (1)")).toBeTruthy();
    expect(sheet.getByText("Keren")).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Sembunyikan" }));
    expect(calls).toHaveLength(0);
    fireEvent.change(sheet.getByRole("combobox"), { target: { value: "data_pribadi" } });
    fireEvent.click(sheet.getByRole("button", { name: "Sembunyikan postingan" }));
    await waitFor(() => expect(sheet.getByText(/Disembunyikan Contoh Panitia · .* · Data pribadi/)).toBeTruthy());
    expect(calls).toEqual([{ url: "/api/admin/wam2026/pemantau", body: { key: "foto:1", action: "sembunyikan", from: "tampil", reason: "data_pribadi", note: "" } }]);
    expect(sheet.getAllByRole("button", { name: "Tampilkan lagi" })).toHaveLength(2);
  });

  it("says why it could not be hidden, and offers no button for a proof of a game", async () => {
    vi.stubGlobal("fetch", answer({ ok: false, message: "Foto ini baru saja ditangani panitia lain." }, 409));
    render(<PemantauAdmin initial={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    fireEvent.click(screen.getByRole("button", { name: "Hari pertama" }));
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan" }));
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan postingan" }));
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByText(/baru saja ditangani/)).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    fireEvent.click(screen.getByRole("button", { name: "Contoh kotak" }));
    expect(screen.queryByRole("button", { name: "Sembunyikan" })).toBeNull();
    expect(screen.getByText(/tidak bisa disembunyikan atau dihapus dari sini/)).toBeTruthy();
  });

  it("deletes a post only after it is confirmed, then closes it and takes it off the list", async () => {
    const calls: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") { calls.push(JSON.parse(String(init.body))); return Response.json({ ok: true, data: null }); }
      return Response.json({ ok: true, data: { ...data, content: data.content.filter(row => row.key !== "foto:1" && row.on !== "foto:1") } });
    }));
    render(<PemantauAdmin initial={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    fireEvent.click(screen.getByRole("button", { name: "Hari pertama" }));
    fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Hapus" })[0]);
    expect(screen.getByText(/dihapus permanen dan tidak bisa dikembalikan/)).toBeTruthy();
    expect(calls).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Hapus postingan permanen" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(calls).toEqual([{ key: "foto:1", action: "hapus", from: "tampil", reason: null, note: "" }]);
    expect(screen.getByText("Postingan sudah dihapus.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Hari pertama" })).toBeNull();
  });

  const judged = (extra: Partial<ContentRow>): PemantauData => ({ ...data, content: data.content.map(row => (row.key === "foto:1" ? { ...row, ...extra } : row)) });
  const spam = { points: 0, held: 20, check: { verdict: "spam" as const, spam: 95, ai: 4, reason: "Foto yang sama dikirim tiga kali.", at: "2027-01-06T10:00:09+07:00" } };

  it("shows what the AI made of each post and filters by it", () => {
    render(<PemantauAdmin initial={judged(spam)} sample={() => detail} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    expect(bodyRows("Konten")[0].textContent).toContain("Spam");
    fireEvent.change(screen.getByRole("combobox", { name: "Penilaian" }), { target: { value: "spam" } });
    expect(bodyRows("Konten")).toHaveLength(1);
    fireEvent.change(screen.getByRole("combobox", { name: "Penilaian" }), { target: { value: "ragu" } });
    expect(screen.getByText(/Tidak ada konten yang cocok/)).toBeTruthy();
  });

  it("says why points are held, and gives them back in one tap", async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") { calls.push({ url, body: JSON.parse(String(init.body)) }); return Response.json({ ok: true, data: null }); }
      return Response.json({ ok: true, data: judged({ points: 20, check: { ...spam.check, decision: { as: "wajar", by: "Contoh Panitia", at: "2027-01-06T20:20:00+07:00" } } }) });
    }));
    render(<PemantauAdmin initial={judged(spam)} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    fireEvent.click(screen.getByRole("button", { name: "Hari pertama" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText(/Foto yang sama dikirim tiga kali/)).toBeTruthy();
    expect(sheet.getByText(/20 poin ditahan/)).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Tandai wajar, kembalikan poin" }));
    await waitFor(() => expect(sheet.getByText(/Ditandai wajar oleh Contoh Panitia/)).toBeTruthy());
    expect(calls).toEqual([{ url: "/api/admin/wam2026/pemantau/nilai", body: { key: "foto:1", as: "wajar" } }]);
    expect(sheet.queryByText(/poin ditahan/)).toBeNull();
  });

  it("lets panitia mark a post that was never judged, and says when that fails", async () => {
    vi.stubGlobal("fetch", answer({ ok: false, message: "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE." }, 503));
    render(<PemantauAdmin initial={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Semua konten" }));
    fireEvent.click(screen.getByRole("button", { name: "Hari pertama" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText(/Belum dinilai/)).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Tandai buatan AI" }));
    await waitFor(() => expect(sheet.getByText(/menunggu pembaruan sistem/)).toBeTruthy());
  });

  it("goes back to the person whose list the post was opened from", () => {
    render(<PemantauAdmin initial={data} sample={() => detail} />);
    fireEvent.click(screen.getByRole("button", { name: "Contoh Satu" }));
    fireEvent.click(screen.getByRole("button", { name: "Konten (2)" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hari pertama" }));
    expect(screen.getByRole("dialog", { name: "Timeline Contoh Satu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(within(screen.getByRole("dialog", { name: "Contoh Satu" })).getByRole("table", { name: "Konten" })).toBeTruthy();
  });

  it("reads again after a failed first read, and names what is missing", async () => {
    vi.stubGlobal("fetch", answer({ ok: true, data: { ...data, missing: ["Komentar"] } }));
    render(<PemantauAdmin initial={null} />);
    expect(screen.getByText(/Data belum bisa dibaca/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Muat ulang" }));
    await waitFor(() => expect(bodyRows("Poin peserta")).toHaveLength(2));
    expect(screen.getByText(/Belum terbaca: Komentar/)).toBeTruthy();
    expect(screen.queryByText(/Data belum bisa dibaca/)).toBeNull();
  });

  it("offers to try again when one person's points cannot be read", async () => {
    vi.stubGlobal("fetch", answer({ ok: false, error: { code: "x", message: "Gagal" } }, 500));
    render(<PemantauAdmin initial={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Contoh Satu" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy());
    vi.stubGlobal("fetch", answer({ ok: true, data: detail }));
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() => expect(screen.getByRole("table", { name: "Rincian poin pribadi" })).toBeTruthy());
  });
});
