import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";
import { isPetaBase, OSM_COPYRIGHT_URL, type PetaBase } from "@/lib/main-wam/peta/base";
import { directionsUrl } from "@/lib/main-wam/peta/link";
import { HOTEL_DEFAULT } from "@/lib/main-wam/peta/geo";
import { participantPlaces, type PetaPlace } from "@/lib/main-wam/peta/places";
import { mainWamPath } from "@/lib/routes";

/*
 * Sekitar hotel, as a participant meets it (KONTRAK 47): the list with its chips and counts, the place sheet (hours and phone only
 * when there are some, never an ATM's phone, one "Arah" with Google's official link), "Di luar peta", the states (offline, empty,
 * the map that did not load) and the attribution link on the map. The map's dragging and pinching need a real screen and are not here.
 */

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/peta" }));

const { PetaScreen } = await import("./PetaScreen");
const { PetaCard } = await import("./PetaCard");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  globalThis.ResizeObserver = class { observe() { /* no layout in jsdom */ } unobserve() { /* none */ } disconnect() { /* none */ } } as never;
});
afterEach(() => cleanup());

const place = (id: string, over: Partial<PetaPlace> = {}): PetaPlace => ({
  id, category: "makan", name: `Tempat ${id}`, address: "Jl. Contoh No. 1", lat: HOTEL_DEFAULT.lat + 0.002, lng: HOTEL_DEFAULT.lng, phone: null, hours: null, note: null, mapsUrl: null, active: true, order: 1, source: "google-maps", ...over,
});
const own = participantPlaces([
  place("lengkap", { name: "Warung Lengkap", phone: "(0341) 5025111", hours: "Setiap hari 08.00 sampai 21.00", note: "Parkir motor di depan", mapsUrl: "https://www.google.com/maps/place/Warung+Lengkap", lat: HOTEL_DEFAULT.lat + 0.003 }),
  place("polos", { name: "Warung Polos", lat: HOTEL_DEFAULT.lat + 0.004 }),
  place("atm-bank", { name: "ATM Bank Contoh", category: "atm", phone: "(021) 1500046", note: "Nomor telepon adalah layanan pusat bank (call center), bukan nomor lokasi ATM", lat: HOTEL_DEFAULT.lat + 0.005 }),
  place("apotek", { name: "Apotek Contoh", category: "kesehatan", lat: HOTEL_DEFAULT.lat + 0.006 }),
], HOTEL_DEFAULT);

type Props = Parameters<typeof PetaScreen>[0];
const ui = (props: Partial<Props> = {}, lang: "id" | "en" = "id") => render(<LangProvider lang={lang}><ToastProvider><PetaScreen center={HOTEL_DEFAULT} places={own} {...props} /></ToastProvider></LangProvider>);
const base = JSON.parse(readFileSync(path.join(process.cwd(), "public", "wam", "peta", "dasar-osm.json"), "utf8")) as unknown;
const loaded = { status: "ok" as const, base: base as PetaBase };

describe("the list", () => {
  it("shows the category chips with their counts, Semua first, nearest place first", () => {
    ui({ force: { view: "daftar", base: loaded } });
    const chips = within(screen.getByRole("group", { name: "Kategori" })).getAllByRole("button");
    expect(chips.map(chip => chip.getAttribute("aria-label"))).toEqual([
      "Semua, 4 tempat", "Makan, 2 tempat", "Belanja, 0 tempat", "Kesehatan, 1 tempat", "ATM dan bank, 1 tempat", "Ibadah, 0 tempat", "Wisata, 0 tempat", "Lainnya, 0 tempat",
    ]);
    const rows = within(screen.getByRole("list", { name: "Daftar tempat" })).getAllByRole("button").map(button => button.getAttribute("aria-label"));
    expect(rows.map(label => label?.split(",")[0])).toEqual(["Warung Lengkap", "Warung Polos", "ATM Bank Contoh", "Apotek Contoh"]);
    expect(rows[0]).toMatch(/^Warung Lengkap, Makan dan minum, \d+ m, \d+ menit jalan kaki$/);
  });

  it("lists both stations under Di luar peta, with Arah by verified coordinates and by car", () => {
    ui({ force: { view: "daftar", base: loaded } });
    expect(screen.getByText("Di luar peta")).toBeTruthy();
    expect(screen.getByText("Stasiun Malang Kota Baru")).toBeTruthy();
    expect(screen.getByText("Stasiun Tugu Yogyakarta · Pintu Timur")).toBeTruthy();
    const arahMalang = screen.getByRole("link", { name: "Arah naik mobil ke Stasiun Malang Kota Baru" }) as HTMLAnchorElement;
    expect(arahMalang.getAttribute("href")).toBe("https://www.google.com/maps/dir/?api=1&destination=-7.97778,112.6374&travelmode=driving");
    const arahTugu = screen.getByRole("link", { name: "Arah naik mobil ke Stasiun Tugu Yogyakarta · Pintu Timur" }) as HTMLAnchorElement;
    expect(arahTugu.getAttribute("href")).toBe("https://www.google.com/maps/dir/?api=1&destination=-7.7891618,110.3646626&travelmode=driving");
  });

  it("filters by a chip, and says so when a category has nothing", () => {
    ui({ force: { view: "daftar", base: loaded } });
    fireEvent.click(screen.getByRole("button", { name: "Kesehatan, 1 tempat" }));
    expect(screen.getAllByRole("button").some(button => (button.getAttribute("aria-label") ?? "").startsWith("Apotek Contoh"))).toBe(true);
    expect(screen.queryByText(/Warung Polos/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wisata, 0 tempat" }));
    expect(screen.getByText("Belum ada titik di kategori ini")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat Semua" }));
    expect(screen.getByText("Warung Polos")).toBeTruthy();
  });
});

describe("the place sheet", () => {
  const sheet = () => screen.getByRole("dialog");

  it("shows hours, phone, note, address, Arah, copy and the Google Maps link when the place has them", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "lengkap" } });
    const dialog = within(sheet());
    expect(dialog.getByText("Setiap hari 08.00 sampai 21.00")).toBeTruthy();
    expect(dialog.getByRole("link", { name: "Telepon (0341) 5025111" }).getAttribute("href")).toBe("tel:03415025111");
    expect(dialog.getByText("Parkir motor di depan")).toBeTruthy();
    expect(dialog.getByText("Jl. Contoh No. 1")).toBeTruthy();
    expect(dialog.getByRole("button", { name: "Salin alamat" })).toBeTruthy();
    const chosen = own.find(item => item.id === "lengkap")!;
    expect(dialog.getByRole("link", { name: "Arah jalan kaki ke Warung Lengkap" }).getAttribute("href")).toBe(directionsUrl(chosen, "walking"));
    expect(dialog.getByRole("link", { name: "Lihat Warung Lengkap di Google Maps" }).getAttribute("href")).toBe("https://www.google.com/maps/place/Warung+Lengkap");
  });

  it("draws no hours, phone, note or Google link for a place that has none, and still has Arah", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "polos" } });
    const dialog = within(sheet());
    expect(dialog.queryByRole("link", { name: /^Telepon/ })).toBeNull();
    expect(dialog.queryByText(/Lihat di Google Maps/)).toBeNull();
    expect(dialog.queryByText(/jam buka|tidak diketahui|belum/i)).toBeNull();
    expect(dialog.getByRole("link", { name: "Arah jalan kaki ke Warung Polos" })).toBeTruthy();
  });

  it("never shows an ATM's phone, nor the collector's note about it", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "atm-bank" } });
    const dialog = within(sheet());
    expect(dialog.queryByRole("link", { name: /^Telepon/ })).toBeNull();
    expect(sheet().textContent).not.toMatch(/1500046|call center/i);
    expect(dialog.getByText("ATM Bank Contoh")).toBeTruthy();
  });

  it("opens the hotel's own sheet with Arah to the centre", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "hotel" } });
    const dialog = within(sheet());
    expect(dialog.getByText("Klub Bunga Theme Park Hotel")).toBeTruthy();
    expect(dialog.getByRole("link", { name: "Arah jalan kaki ke Klub Bunga Theme Park Hotel" }).getAttribute("href")).toBe(directionsUrl(HOTEL_DEFAULT, "walking"));
  });

  it("opens on arrival from Detail sesi, and ignores a name that is not a place", () => {
    const first = ui({ initialPlace: "polos", force: { view: "peta", base: loaded } });
    expect(within(screen.getByRole("dialog")).getByText("Warung Polos")).toBeTruthy();
    first.unmount();
    ui({ initialPlace: "tidak-ada", force: { view: "peta", base: loaded } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the place sheet open after pointerDown, pointerUp, and click on a map pin", () => {
    ui({ force: { view: "peta", base: loaded } });
    const pin = screen.getByRole("button", { name: /^Warung Lengkap,/ });
    fireEvent.pointerDown(pin, { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 100 });
    fireEvent.pointerUp(pin, { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 100 });
    fireEvent.click(pin);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Warung Lengkap")).toBeTruthy();
  });

  it("writes the sheet in English", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "polos" } }, "en");
    expect(within(sheet()).getByRole("link", { name: "Walking directions to Warung Polos" })).toBeTruthy();
    expect(within(sheet()).getByRole("button", { name: "Copy address" })).toBeTruthy();
  });
});

describe("the states", () => {
  it("offline keeps the screen and turns Arah into a button that says why", () => {
    ui({ force: { view: "daftar", base: loaded, sheet: "polos", offline: true } });
    expect(screen.getByText(/^Offline\./)).toBeTruthy();
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByRole("link", { name: /^Arah/ })).toBeNull();
    const arah = dialog.getByRole("button", { name: /Arah/ });
    expect(arah.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(arah);
    expect(screen.getByText("Arah butuh internet")).toBeTruthy();
  });

  it("a map that did not load says so and the list is still there", () => {
    ui({ force: { view: "peta", base: { status: "gagal" } } });
    expect(screen.getByText("Peta belum dapat dimuat")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lihat daftar" }));
    expect(screen.getByText("Di luar peta")).toBeTruthy();
    expect(screen.getByText("Warung Polos")).toBeTruthy();
  });

  it("a map still loading draws only its own skeleton, the chips and the switch stay", () => {
    ui({ force: { view: "peta", base: { status: "memuat" } } });
    expect(screen.getByRole("group", { name: "Kategori" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Tampilan" })).toBeTruthy();
  });
});

describe("the map", () => {
  it("credits OpenStreetMap with a link to its copyright page, and has the hotel pin and the zoom buttons", () => {
    ui({ force: { view: "peta", base: loaded } });
    const credit = screen.getByRole("link", { name: "kontributor OpenStreetMap" });
    expect(credit.getAttribute("href")).toBe(OSM_COPYRIGHT_URL);
    expect(credit.getAttribute("target")).toBe("_blank");
    expect(credit.getAttribute("rel")).toContain("noopener");
    expect(screen.getByRole("button", { name: "Perbesar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Perkecil" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Klub Bunga Theme Park Hotel/ })).toBeTruthy();
    expect(isPetaBase(base)).toBe(true);
  });

  it("opens a place's sheet from its pin and only asks for the location when Lokasiku is tapped", () => {
    ui({ force: { view: "peta", base: loaded } });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Warung Polos/ }));
    expect(within(screen.getByRole("dialog")).getByText("Warung Polos")).toBeTruthy();
  });

  it("explains in one sentence that the location stays on the phone, before asking", () => {
    ui({ force: { view: "peta", base: loaded, locationSheet: "ask" } });
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Lokasimu hanya dipakai di HP ini dan tidak dikirim ke server.")).toBeTruthy();
    expect(dialog.getByRole("button", { name: "Izinkan lokasi" })).toBeTruthy();
  });
});

describe("Lokasiku", () => {
  type Ok = (position: { coords: { latitude: number; longitude: number; accuracy: number } }) => void;
  type Fail = (error: { code: number; PERMISSION_DENIED: number }) => void;
  let answer: { ok: Ok; fail: Fail } | null = null;
  const watchPosition = vi.fn((ok: Ok, fail: Fail) => { answer = { ok, fail }; return 7; });
  const clearWatch = vi.fn();
  beforeEach(() => { answer = null; watchPosition.mockClear(); clearWatch.mockClear(); Object.defineProperty(navigator, "geolocation", { value: { watchPosition, clearWatch }, configurable: true }); });
  const askAndAllow = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Lokasiku" }));
    fireEvent.click(await screen.findByRole("button", { name: "Izinkan lokasi" }));
  };

  it("does not ask the phone for a position until the person says yes to the sentence", async () => {
    ui({ force: { view: "peta", base: loaded } });
    expect(watchPosition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Lokasiku" }));
    expect(await screen.findByText("Lokasimu hanya dipakai di HP ini dan tidak dikirim ke server.")).toBeTruthy();
    const allow = await screen.findByRole("button", { name: "Izinkan lokasi" }); // reachable once the dialog is open
    expect(watchPosition).not.toHaveBeenCalled();
    fireEvent.click(allow);
    expect(watchPosition).toHaveBeenCalledTimes(1);
  });

  it("draws the position and sends nothing anywhere when it is inside the 3 km", async () => {
    const send = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", send);
    ui({ force: { view: "peta", base: loaded } });
    await askAndAllow();
    await act(async () => { answer?.ok({ coords: { latitude: HOTEL_DEFAULT.lat + 0.003, longitude: HOTEL_DEFAULT.lng, accuracy: 18 } }); });
    expect(screen.getByRole("button", { name: /^Lokasiku, aktif/ })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(send).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("says so when the person is beyond the 3 km, and offers Arah to the hotel by car", async () => {
    ui({ force: { view: "peta", base: loaded } });
    await askAndAllow();
    await act(async () => { answer?.ok({ coords: { latitude: HOTEL_DEFAULT.lat - 0.05, longitude: HOTEL_DEFAULT.lng, accuracy: 30 } }); });
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Kamu di luar peta")).toBeTruthy();
    expect(dialog.getByRole("link", { name: "Arah naik mobil ke Klub Bunga Theme Park Hotel" }).getAttribute("href")).toBe(directionsUrl(HOTEL_DEFAULT, "driving"));
  });

  it("explains a refusal calmly and keeps the map usable", async () => {
    ui({ force: { view: "peta", base: loaded } });
    await askAndAllow();
    await act(async () => { answer?.fail({ code: 1, PERMISSION_DENIED: 1 }); });
    expect(within(screen.getByRole("dialog")).getByText("Lokasi tidak diizinkan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    expect(screen.getByRole("button", { name: "Perbesar" })).toBeTruthy();
  });
});

describe("Beranda's card", () => {
  it("is one neutral link to the map with the count of places", () => {
    render(<LangProvider lang="id"><PetaCard points={own.map(item => item.point)} count={own.length} /></LangProvider>);
    const link = screen.getByRole("link", { name: "Buka peta sekitar hotel" });
    expect(link.getAttribute("href")).toBe(mainWamPath.map());
    expect(within(link).getByText("Sekitar hotel · 3 km")).toBeTruthy();
    expect(within(link).getByText(/^4 tempat/)).toBeTruthy();
  });
  it("counts in English with the singular", () => {
    render(<LangProvider lang="en"><PetaCard points={[]} count={1} /></LangProvider>);
    expect(screen.getByText(/^1 place:/)).toBeTruthy();
  });
});
