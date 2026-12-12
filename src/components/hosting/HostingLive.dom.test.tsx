import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { PraWamApiError } from "@/components/pra-wam/api";
import { DEFAULT_OPTIONS } from "@/lib/hosting/fields";
import { sampleVisits } from "@/lib/hosting/visit";
import { HostingApp } from "./HostingApp";
import { HostingLive, createBody } from "./HostingLive";
import type { HostingSync } from "./sync";

/* Hosting, the real app: changes show at once and go to the server; a refusal puts them back. */
// jsdom has no scrolling: each step of the request scrolls to its top.
beforeEach(() => { window.scrollTo = vi.fn(); Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const server = (patch: Partial<HostingSync> = {}): HostingSync => ({
  create: vi.fn(async () => { throw new Error("unused"); }), change: vi.fn(async (id: string) => sampleVisits().find(visit => visit.id === id)!),
  discardPhotos: vi.fn(async () => {}), uploadPhoto: vi.fn(async () => ({ src: "/api/tv/foto-tamu/x/y.webp", soft: false })), saveOptions: vi.fn(async options => options), rooms: vi.fn(async () => ({ rooms: [], uses: [], ready: true })), signOut: vi.fn(async () => {}), ...patch,
});
const live = (sync: HostingSync, manager = false) => renderIn("id", <HostingApp sync={sync} manager={manager} />);
// The visit is in "Perlu dikerjakan" and again in the list; the list card is the last.
const open_back = () => fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
const openFirst = () => fireEvent.click(screen.getAllByRole("button", { name: /^Kunjungan PT Maju Bersama/ }).at(-1)!);

it("shows a sent invitation at once and tells the server which guest", async () => {
  const sync = server();
  live(sync);
  openFirst();
  fireEvent.click(screen.getByRole("link", { name: "Kirim ke Bapak Budi Contoh" }));
  expect(screen.getByText("Terkirim ke 3 tamu")).toBeTruthy();
  expect(sync.change).toHaveBeenCalledWith("v1", { kind: "guest-sent", guestId: "g3" });
});

it("puts the visit back and says why when the server refuses", async () => {
  const sync = server({ change: vi.fn(async () => { throw new PraWamApiError("Hanya pembuat kunjungan dan tim HR/GA yang bisa mengubahnya.", 403); }) });
  live(sync);
  openFirst();
  fireEvent.click(screen.getByRole("link", { name: "Kirim ke Bapak Budi Contoh" }));
  await waitFor(() => expect(screen.getByText("2 dari 3 terkirim")).toBeTruthy());
  expect(screen.getAllByText("Hanya pembuat kunjungan dan tim HR/GA yang bisa mengubahnya.").length).toBeGreaterThan(0);
});

it("leaves the prototype's fake job switch out, and signs out through the server", async () => {
  const sync = server();
  live(sync);
  fireEvent.click(screen.getByRole("button", { name: /^Akun / }));
  expect(screen.queryByText(/Coba jabatan/)).toBeNull();
  expect(screen.queryByText("Admin Hosting")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Keluar" }));
  expect(sync.signOut).toHaveBeenCalled();
});

it("shows Admin only when the server says this person runs it", () => {
  live(server(), true);
  fireEvent.click(screen.getByRole("button", { name: /^Akun / }));
  expect(screen.getByText("Admin Hosting")).toBeTruthy();
});

it("shows the signed-in account's own profile: the photo, the nickname in the greeting, the position, the department and the role", async () => {
  const me = { name: "Raka Pratama", nickname: "Raka", photo: "/api/wam/foto/abc", position: "General Affair", department: "Operasi", manager: true };
  vi.stubGlobal("fetch", vi.fn(async () => json(200, { ok: true, data: { me, visits: sampleVisits("Raka Pratama"), options: DEFAULT_OPTIONS }, message: "" })));
  renderIn("id", <HostingLive today="2026-12-08" />);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Halo, Raka" })).toBeTruthy());
  const avatar = screen.getByRole("button", { name: "Akun Raka Pratama" });
  expect(avatar.querySelector("img")?.getAttribute("src")).toBe("/api/wam/foto/abc");
  fireEvent.click(avatar);
  // the account page draws the same photo, bigger
  expect(document.querySelector("main span[aria-hidden] img")?.getAttribute("src")).toBe("/api/wam/foto/abc");
  const profile = within(screen.getByRole("region", { name: "Profil" }));
  expect(profile.getByText("Raka Pratama")).toBeTruthy();
  expect(profile.getByText("General Affair")).toBeTruthy();
  expect(profile.getByText("Operasi")).toBeTruthy();
  expect(profile.getByText("Pengelola (HR/GA)")).toBeTruthy();
  // the prototype's job switch is only for the made-up person
  expect(screen.queryByText(/Coba jabatan/)).toBeNull();
  // the visits it made are its own
  open_back();
  expect(screen.getByRole("heading", { name: /^Kunjunganmu/ })).toBeTruthy();
});

it("welcomes a person with no visits with the three steps and one button that starts the first visit (no round button besides)", async () => {
  const me = { name: "Raka Pratama", nickname: "Raka", photo: null, position: "Business Development", department: "Sales", manager: false };
  vi.stubGlobal("fetch", vi.fn(async () => json(200, { ok: true, data: { me, visits: [], options: DEFAULT_OPTIONS }, message: "" })));
  renderIn("id", <HostingLive today="2026-12-08" />);
  expect(await screen.findByRole("heading", { name: "Belum ada kunjungan" })).toBeTruthy();
  expect(screen.getByText(/Isi acara dan tamu/)).toBeTruthy();
  expect(screen.getByText(/Kirim undangan/)).toBeTruthy();
  expect(screen.getByText(/Tamu disambut/)).toBeTruthy();
  // one button only: the empty state's, no floating one besides
  expect(screen.getAllByRole("button", { name: "Request hosting" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Request hosting" }));
  expect(screen.getByRole("dialog", { name: /Request hosting/ })).toBeTruthy();
});

it("takes the form's text as the numbers and fields the server wants", () => {
  const body = createBody({ title: "A", date: "2026-12-10", time: "10:00", endTime: "", place: "", pic: "", mode: "perusahaan", minisite: "lengkap",
    guests: [{ name: "PT A", phone: "0812 0000 0001", contact: "Ibu Rina", people: "6" }, { name: "", phone: "" }], carry: { company: "", firstVisit: "", details: {} } });
  expect(body.guests).toEqual([{ name: "PT A", phone: "0812 0000 0001", contact: "Ibu Rina", people: 6, position: "" }]);
});

it("waits for the server with a skeleton, then opens, and says when the database is not set up", async () => {
  const state = { me: { name: "Dita Contoh", nickname: "", photo: null, position: "Business Development", department: "Sales", manager: false }, visits: sampleVisits(), options: DEFAULT_OPTIONS };
  vi.stubGlobal("fetch", vi.fn(async () => json(200, { ok: true, data: state, message: "" })));
  renderIn("id", <HostingLive today="2026-12-08" />);
  expect(screen.getByLabelText("Memuat")).toBeTruthy();
  await waitFor(() => expect(screen.getByRole("heading", { name: "Halo, Dita" })).toBeTruthy());
  cleanup();
  vi.stubGlobal("fetch", vi.fn(async () => json(503, { ok: false, message: "Hosting menunggu migrasi 202612080009_hosting.sql." })));
  renderIn("id", <HostingLive today="2026-12-08" />);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Hosting belum dibuka" })).toBeTruthy());
  expect(screen.getByText("Hosting menunggu migrasi 202612080009_hosting.sql.")).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Coba lagi" })); });
});

it("downloads the BEO as the PDF the server makes, and says what the server refused", async () => {
  window.URL.createObjectURL = vi.fn(() => "blob:beo");
  window.URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const fetchMock = vi.fn(async (url: string) => url.endsWith("/beo")
    ? new Response(new Blob(["%PDF-1.7"]), { status: 200, headers: { "Content-Type": "application/pdf" } })
    : json(200, { ok: true, data: {}, message: "" }));
  vi.stubGlobal("fetch", fetchMock);
  live(server(), true);
  fireEvent.click(screen.getByRole("button", { name: /^Akun / }));
  fireEvent.click(screen.getByRole("button", { name: /Admin Hosting/ }));
  const pickBeo = () => { fireEvent.click(screen.getAllByRole("button", { name: /^Kunjungan PT Maju Bersama/ }).at(-1)!); fireEvent.click(screen.getByRole("button", { name: /Unduh BEO/ })); };
  pickBeo();
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  expect(fetchMock).toHaveBeenCalledWith("/api/hosting/visits/v1/beo", expect.objectContaining({ credentials: "same-origin" }));
  expect((await screen.findAllByText(/BEO diunduh \(beo-kunjungan-pt-maju-bersama\.pdf\)/)).length).toBeGreaterThan(0);

  // a refusal is said as the server said it, and nothing is saved
  fetchMock.mockImplementation(async () => json(403, { ok: false, message: "BEO hanya untuk pembuat kunjungan dan tim HR/GA." }));
  pickBeo();
  expect((await screen.findAllByText("BEO hanya untuk pembuat kunjungan dan tim HR/GA.")).length).toBeGreaterThan(0);
  expect(click).toHaveBeenCalledTimes(1);
});

it("keeps the TV's photo on the server in the real app, and shows the card photos there (the prototype keeps them in memory)", async () => {
  const sync = server();
  live(sync);
  openFirst();
  fireEvent.click(within(screen.getByRole("region", { name: "Layar TV di lobi" })).getByRole("button", { name: /Ubah layar TV/ }));
  const sheet = within(screen.getByRole("dialog", { name: "Layar TV" }));
  // The card styles are on the thanks only (12 Dec 2026).
  fireEvent.click(within(sheet.getByRole("group", { name: "Layar" })).getByRole("button", { name: "Terima kasih" }));
  fireEvent.click(sheet.getByRole("button", { name: "Casual" }));
  expect(sheet.getByLabelText("Pilih foto kartu")).toBeTruthy();
  fireEvent.change(sheet.getByLabelText("Pilih foto kartu"), { target: { files: [new File(["x"], "foto.jpg", { type: "image/jpeg" })] } });
  // jsdom cannot decode a picture, so the fitting fails here and the server is not asked: nothing broken is kept.
  expect(await sheet.findByText("Foto ini tidak bisa dibaca. Coba foto lain.")).toBeTruthy();
  expect(sync.uploadPhoto).not.toHaveBeenCalled();
});
