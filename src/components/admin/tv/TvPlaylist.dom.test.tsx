import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TV_DEFAULT_SETTINGS } from "@/lib/pra-wam/tv";
import type { TvAdmin, TvAdminItem } from "@/lib/server/pra-wam/tv";
import { putFile } from "@/components/pra-wam/photoUpload";
import { TvPlaylist } from "./TvPlaylist";

// The browser sends a file to storage by itself; a test only needs to know it was asked to, and that storage answered 200.
vi.mock("@/components/pra-wam/photoUpload", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/pra-wam/photoUpload")>()), putFile: vi.fn(async () => 200) }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
// jsdom has no modal dialogs: a sheet is open when it has the attribute.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

const always = { showFrom: null, showUntil: null, timeFrom: null, timeUntil: null, screenIds: [] as string[] };
const row = (id: string, kind: TvAdminItem["kind"], more: Partial<TvAdminItem> = {}): TvAdminItem => ({ id, kind, title: "", body: "", seconds: 15, active: true, slideId: null, design: "werkudara", videoFile: false, call: "", date: "", ...always, ...more });
const admin = (more: Partial<TvAdmin> = {}): TvAdmin => ({
  migrated: true, slugReady: true, lookReady: true, storageReady: true, now: "2026-11-10T03:00:00Z", slides: [], settings: TV_DEFAULT_SETTINGS,
  screens: [{ id: "lobi", name: "Lobi", slug: "lobi", keyHint: "", lastSeenAt: null, width: null, height: null, createdAt: "2026-11-10T00:00:00Z", lastItem: null, playsVideo: true }],
  items: [
    row("a", "kalender_hari"),
    row("b", "kalender_minggu", { active: false }),
    row("c", "sambutan"),
    row("d", "tamu", { title: "Contoh Satu", body: "Terima kasih sudah berkunjung ke kantor kami." }),
    row("f", "video", { title: "Annual Meeting 2025", body: "FWN1B1B7Gu8" }),
    row("e", "teks", { title: "Rapat bulanan pindah ke lantai dua mulai pekan depan", body: "Mohon perhatikan papan ruang.", showFrom: "2026-12-01", showUntil: "2026-12-10", timeFrom: "08:00", timeUntil: "17:00", screenIds: ["lobi"] }),
  ],
  welcomeReady: true, takeover: null, welcomes: ["PT Contoh Dua Sejahtera"], videoReady: true, ...more,
});
const show = (data = admin()) => render(<TvPlaylist initial={data} crumbs={["Admin TV", "Tayangan"]} title="Tayangan" />);

/*
 * With TV_PLAYLIST_HTML set to a folder, the rendered page is also written there as plain HTML with
 * the real stylesheets, to look at in a browser at a desktop's and a phone's width.
 */
/** The test run names a class "_plRow_15c4ec"; the stylesheets as written say ".plRow". */
const plain = (html: string) => html.replace(/_([A-Za-z][A-Za-z0-9]*)_[0-9a-f]{6}(?=[ "])/g, "$1");
function keep(name: string, container: HTMLElement) {
  const folder = process.env.TV_PLAYLIST_HTML;
  if (!folder) return;
  const sheets = ["src/app/globals.css", "src/components/console/console.module.css", "src/components/admin/wam/akun/akun.module.css", "src/components/admin/wam-acara/isi/isi.module.css", "src/components/admin/tv/tv-playlist.module.css"]
    .map(path => readFileSync(path, "utf8")).join("\n");
  writeFileSync(`${folder}/${name}.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title><style>${sheets}</style></head>`
    + `<body style="margin:0"><div class="themeAdmin canvas"><div class="panel"><div class="panelBody">${plain(container.innerHTML)}</div></div></div></body></html>`);
}

describe("Admin TV → Tayangan", () => {
  it("shows one TV's list from the TV dropdown: a TV with its own list plays only the rows that tick it (15 Des 2026)", () => {
    const data = admin();
    show({ ...data, screens: [{ ...data.screens[0], ownList: true }] });
    const list = () => within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).queryAllByRole("listitem");
    expect(list()).toHaveLength(6);
    fireEvent.change(screen.getByRole("combobox", { name: "Lihat tayangan untuk TV" }), { target: { value: "lobi" } });
    expect(list()).toHaveLength(1);
    expect(list()[0].textContent).toContain("Rapat bulanan");
    fireEvent.change(screen.getByRole("combobox", { name: "Lihat tayangan untuk TV" }), { target: { value: "utama" } });
    expect(list()).toHaveLength(5);
  });
  it("shows every tayangan as one row: a picture of the slide, its name, one line of facts, its state", () => {
    const { container } = show();
    const rows = within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem");
    expect(rows).toHaveLength(6);
    expect(rows[0].textContent).toContain("Kalender hari ini");
    expect(rows[0].textContent).toContain("Dari WAM · 15 detik · Semua TV · Setiap hari");
    expect(rows[1].textContent).toContain("Disembunyikan");
    expect(rows[2].textContent).toContain("Hari ini: PT Contoh Dua Sejahtera");
    expect(rows[4].textContent).toContain("Sampai video selesai · Semua TV · Setiap hari");
    // Small chips say where each row plays: every row on the board, and on the one for old TVs unless that passes it over (a YouTube video).
    expect(rows[0].textContent).toContain("TVLite");
    expect(rows[4].textContent).toContain("TVTidak di lite");
    expect(within(rows[4]).getByText("Tidak di lite").getAttribute("title")).toContain("YouTube");
    expect(rows[5].textContent).toContain("Lobi · 1 Des – 10 Des · 08.00–17.00");
    // Each row opens with a drawing of its slide; a typed one shows its own words in it.
    expect(rows.every(item => !!item.querySelector("svg[viewBox='0 0 160 90']"))).toBe(true);
    expect(rows[3].querySelector("svg[viewBox='0 0 160 90']")?.textContent).toContain("Contoh Satu");
    keep("daftar", container);
  });

  it("has one main action, and filters by state with the number of each", () => {
    show();
    expect(screen.getByRole("button", { name: "Tambah tayangan" })).toBeTruthy();
    const chips = within(screen.getByRole("group", { name: "Tampilkan" }));
    expect(chips.getByRole("button", { name: "Semua 6" })).toBeTruthy();
    expect(chips.getByRole("button", { name: "Tayang 5" })).toBeTruthy();
    fireEvent.click(chips.getByRole("button", { name: "Disembunyikan 1" }));
    const rows = within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("Kalender minggu ini");
    // The order is changed where every row shows.
    expect(screen.queryByRole("button", { name: /^Naikkan / })).toBeNull();
  });

  it("keeps on a row only the arrows; the row itself opens the rest", () => {
    show();
    for (const name of ["Naikkan", "Turunkan", "Atur"]) expect(screen.getAllByRole("button", { name: new RegExp(`^${name} `) })).toHaveLength(6);
    expect((screen.getByRole("button", { name: "Naikkan Kalender hari ini" }) as HTMLButtonElement).disabled).toBe(true);
    for (const name of ["Simpan", "Hapus", "Sembunyikan", "Tayangkan sekarang"]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("opens a tayangan in a sheet with its words, when and where it plays, and the other actions", () => {
    const { container } = show();
    fireEvent.click(screen.getByRole("button", { name: "Atur Contoh Satu" }));
    const sheet = within(screen.getByRole("dialog", { name: "Contoh Satu" }));
    expect((sheet.getByLabelText("Nama tamu") as HTMLInputElement).value).toBe("Contoh Satu");
    expect((sheet.getByLabelText("Lama tayang") as HTMLSelectElement).value).toBe("15");
    // A typed welcome picks its design; it has no visit, so no cover photo to pick.
    const design = sheet.getByLabelText("Desain layar") as HTMLSelectElement;
    expect(design.value).toBe("werkudara");
    expect([...design.options].map(option => option.value)).toEqual(["werkudara", "polos"]);
    for (const name of ["Isi", "Kapan tayang", "Di TV mana"]) expect(sheet.getByRole("group", { name })).toBeTruthy();
    for (const name of ["Simpan", "Batal", "Hapus", "Sembunyikan", "Tayangkan sekarang"]) expect(sheet.getByRole("button", { name })).toBeTruthy();
    // The order can be changed from here too: a phone's rows carry no arrows.
    expect(screen.getByText(/^Urutan 4 dari 6 · /)).toBeTruthy();
    expect((sheet.getByRole("button", { name: "Naikkan urutan" }) as HTMLButtonElement).disabled).toBe(false);
    expect(sheet.getByRole("button", { name: "Turunkan urutan" })).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Tayangkan sekarang" }));
    expect((sheet.getByLabelText("Lama") as HTMLSelectElement).value).toBe("15");
    expect(sheet.getByRole("button", { name: "Mulai tayangkan" })).toBeTruthy();
    keep("ubah", container);
    fireEvent.click(sheet.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Atur Rapat bulanan/ }));
    expect((screen.getByLabelText("Judul") as HTMLInputElement).value).toContain("Rapat bulanan");
    expect((screen.getByLabelText("Lobi") as HTMLInputElement).checked).toBe(true);
  });

  it("offers Tayangkan lagi for a hidden tayangan, and no Tayangkan sekarang before its migration", () => {
    show(admin({ welcomeReady: false }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Kalender minggu ini" }));
    expect(screen.getByRole("button", { name: "Tayangkan lagi" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tayangkan sekarang" })).toBeNull();
    expect(screen.getByText(/menunggu migrasi 202611100008/)).toBeTruthy();
  });

  it("lets a video play with its sound, and keeps a file's length for old TVs", () => {
    const data = admin();
    const video = { ...data.items!.find(item => item.kind === "video")!, videoFile: true, body: "pra-wam/tv/video/contoh.mp4", sound: false, length: 95 };
    const { container } = show({ ...data, soundReady: true, items: data.items!.map(item => (item.kind === "video" ? video : item)) });
    fireEvent.click(screen.getByRole("button", { name: "Atur Annual Meeting 2025" }));
    // The video's name on the screen: a few seconds at the start unless said otherwise.
    const naming = within(screen.getByRole("radiogroup", { name: "Judul video di layar" }));
    expect((naming.getByRole("radio", { name: /Sebentar di awal/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(naming.getByRole("radio", { name: /Terus tampil/ }));
    expect(screen.getByText(/chip kecil di pojok kiri atas/)).toBeTruthy();
    const sound = within(screen.getByRole("radiogroup", { name: "Suara video" }));
    expect((sound.getByRole("radio", { name: /Tanpa suara/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(sound.getByRole("radio", { name: /Dengan suara/ }));
    expect(screen.getByText(/tekan OK di remote sekali/)).toBeTruthy();
    const length = screen.getByLabelText("Lama video (detik)") as HTMLInputElement;
    expect(length.value).toBe("95");
    // A length no video has is refused before it is sent.
    fireEvent.change(length, { target: { value: "2" } });
    expect(screen.getByText(/antara 3 dan 1.800 detik/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
    keep("suara", container);
  });

  it("says that old TVs pass over a YouTube video", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Atur Annual Meeting 2025" }));
    expect(screen.getByText(/TV lama \(alamat \/lite\) melewati video YouTube/)).toBeTruthy();
    expect(screen.queryByLabelText("Lama video (detik)")).toBeNull();
  });

  it("adds through one sheet that first asks what to add, in plain words", () => {
    const { container } = show();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    const pick = () => screen.getByRole("dialog");
    expect(within(pick()).getAllByRole("listitem")).toHaveLength(7);
    keep("tambah", container);
    const choose = (name: RegExp) => fireEvent.click(within(pick()).getByRole("button", { name }));
    const back = () => fireEvent.click(within(pick()).getByRole("button", { name: "Jenis lain" }));

    choose(/^Jadwal dan info otomatis/);
    expect(screen.getByRole("button", { name: "Tambah Timeline Pra WAM" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tambah Kalender hari ini" })).toBeNull();
    back();

    choose(/^Sambutan tamu/);
    const addGuest = screen.getByRole("button", { name: "Tambah sambutan" }) as HTMLButtonElement;
    expect(addGuest.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Nama tamu"), { target: { value: "Contoh Tiga" } });
    expect(pick().querySelector("svg[viewBox='0 0 160 90']")?.textContent).toContain("Contoh Tiga");
    expect(addGuest.disabled).toBe(false);
    back();

    choose(/^Ucapan ulang tahun/);
    const addBirthday = screen.getByRole("button", { name: "Tambah ucapan" }) as HTMLButtonElement;
    expect(addBirthday.disabled).toBe(true);
    // The photo is picked right here, before the greeting is added.
    expect(screen.getByRole("button", { name: "Pilih foto" })).toBeTruthy();
    expect((screen.getByLabelText("Ucapan") as HTMLTextAreaElement).value).toContain("May you always find happiness");
    expect((screen.getByLabelText("Tanggal ulang tahun") as HTMLInputElement).value).toBe("2026-11-10");
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Contoh Empat" } });
    fireEvent.change(screen.getByLabelText("Nama panggilan"), { target: { value: "Bu Contoh" } });
    expect(addBirthday.disabled).toBe(false);
    expect(pick().querySelector("svg[viewBox='0 0 160 90']")?.textContent).toContain("Happy Birthday Bu Contoh");
    back();

    choose(/^Video/);
    const addVideo = screen.getByRole("button", { name: "Tambah video" }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText("Alamat video YouTube"), { target: { value: "https://example.com/video" } });
    expect(addVideo.disabled).toBe(true);
    expect(screen.getByText("Alamat ini bukan alamat video YouTube.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Alamat video YouTube"), { target: { value: "https://youtu.be/FWN1B1B7Gu8" } });
    expect(addVideo.disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Unggah berkas video" })).toBeTruthy();
    back();

    choose(/^Gambar/);
    expect(screen.getByRole("button", { name: "Unggah gambar" })).toBeTruthy();
    fireEvent.click(within(pick()).getByRole("button", { name: "Selesai" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("picks several tayangan and deletes them together after asking once", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true, data: admin({ items: [row("c", "sambutan")] }), message: "2 tayangan dihapus." }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pilih" }));
    // While picking, a row ticks instead of opening, and the arrows step aside.
    expect(screen.queryByRole("button", { name: /^Naikkan/ })).toBeNull();
    expect((screen.getByRole("button", { name: /^Hapus/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Pilih Kalender hari ini" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pilih Kalender minggu ini" }));
    expect(screen.getByText("2 dipilih")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus 2" }));
    const ask = within(await screen.findByRole("dialog", { name: "Hapus 2 tayangan?" }));
    fireEvent.click(ask.getByRole("button", { name: "Hapus 2" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/items/bulk");
    expect(JSON.parse(init.body as string)).toEqual({ action: "hapus", ids: ["a", "b"] });
    await waitFor(() => expect(screen.getByRole("button", { name: "Pilih" })).toBeTruthy());
  });

  it("hides every tayangan shown at once with Pilih semua", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true, data: admin(), message: "6 tayangan disembunyikan." }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pilih" }));
    fireEvent.click(screen.getByLabelText("Pilih semua yang tampil (6)"));
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ action: "sembunyikan", ids: ["a", "b", "c", "d", "f", "e"] });
  });

  it("invites to add the first tayangan when the list is empty", () => {
    show(admin({ items: [] }));
    expect(screen.getByText(/Belum ada tayangan/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan pertama" }));
    expect(screen.getByRole("dialog", { name: "Tambah tayangan" })).toBeTruthy();
  });

  it("says at the top what takes the TVs over, with the way to stop it", () => {
    show(admin({ takeover: { itemId: "d", until: "2026-11-10T03:15:00Z", screenIds: [] } }));
    expect(screen.getByRole("status").textContent).toContain("Contoh Satu sedang mengambil alih semua TV, sampai 10.15 WIB");
    expect(screen.getByRole("button", { name: "Hentikan" })).toBeTruthy();
    expect(screen.getByText("Mengambil alih")).toBeTruthy();
  });
});

describe("a picture on a TV laid out in two rows", () => {
  const withPicture = (more: Partial<TvAdmin> = {}) => {
    const data = admin(more);
    return { ...data, items: [...data.items!, { ...data.items![0], id: "g", kind: "gambar" as const, title: "Rapat Contoh", slideId: "s1", strip: true }] };
  };

  it("says where the picture goes and lets its sheet move it, once TVs can be laid out so", () => {
    show(withPicture({ rowsReady: true }));
    expect(screen.getByText(/Baris foto bawah/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Contoh" }));
    expect((screen.getByLabelText("Di TV dua baris") as HTMLSelectElement).value).toBe("bawah");
  });

  it("says nothing of it before that migration", () => {
    show(withPicture());
    expect(screen.queryByText(/Baris foto bawah/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Contoh" }));
    expect(screen.queryByLabelText("Di TV dua baris")).toBeNull();
  });
});

describe("WLM's race in the playlist", () => {
  const withRace = (more: Partial<TvAdmin> = {}) => { const data = admin(more); return { ...data, items: [...data.items!, row("r", "peringkat", { seconds: 30 })] }; };

  it("says where it comes from and that old TVs do not play it", () => {
    const { container } = show(withRace());
    const race = screen.getByRole("button", { name: "Atur Peringkat WLM" }).closest("li") as HTMLElement;
    keep("daftar-peringkat", container);
    expect(race.textContent).toContain("Dari WLM · 30 detik");
    expect(within(race).getByText("Tidak di lite").getAttribute("title")).toContain("peringkat");
  });

  it("can be added once, and the add pane warns that the TV address is open to anyone", () => {
    const { container } = show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Jadwal dan info otomatis/ }));
    expect(screen.getByRole("button", { name: "Tambah Peringkat WLM" })).toBeTruthy();
    keep("tambah-peringkat", container);
    expect(screen.getByText(/Peringkat WLM menampilkan nama, departemen, poin, dan foto profil/)).toBeTruthy();
    cleanup();
    show(withRace());
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Jadwal dan info otomatis/ }));
    expect(screen.queryByRole("button", { name: "Tambah Peringkat WLM" })).toBeNull();
  });

  it("is given a long time to go by, up to two minutes, in its sheet", () => {
    show(withRace());
    fireEvent.click(screen.getByRole("button", { name: "Atur Peringkat WLM" }));
    const time = screen.getByLabelText("Lama tayang") as HTMLSelectElement;
    expect(time.value).toBe("30");
    expect([...time.options].map(option => option.value).slice(-2)).toEqual(["90", "120"]);
  });
});

describe("the drawing of a welcome with a long name", () => {
  it("writes the name whole in the lines the TV breaks it into, and the company under it, never cut with an ellipsis", () => {
    const data = admin();
    const long = row("l", "tamu", { title: "Bapak Ryo Panintama Yuniar Putra", body: "BCA Insurance" });
    const { container } = show({ ...data, items: [long] });
    const drawing = container.querySelector("svg[viewBox='0 0 160 90']")!;
    const lines = [...drawing.querySelectorAll("text")].map(line => line.textContent);
    expect(lines).toEqual(["Bapak Ryo Panintama", "Yuniar Putra", "BCA Insurance"]);
    expect(drawing.textContent).not.toContain("…");
    cleanup();
    // The other design: the name in its own lines too.
    const plainRow = show({ ...data, items: [{ ...long, design: "polos" }] }).container.querySelector("svg[viewBox='0 0 160 90']")!;
    expect([...plainRow.querySelectorAll("text")].map(line => line.textContent).join(" ")).toContain("Bapak Ryo Panintama Yuniar Putra");
    expect(plainRow.textContent).not.toContain("Pu…");
  });
});

describe("the playlist with the longest words it may hold", () => {
  it("writes a name, a note, a schedule and the TVs in full, and never cuts them with an ellipsis", () => {
    const long = "Poster Penerimaan Karyawan Baru Angkatan Pertama Tahun Dua Ribu Dua Puluh Enam Werkudara Group";
    const data = admin({ screens: [{ id: "lobi", name: "Pantry Lantai Dua Gedung Sebelah Timur Dekat Ruang Rapat Besar", slug: "pantry", keyHint: "", lastSeenAt: null, width: null, height: null, createdAt: "2026-11-10T00:00:00Z", lastItem: null, playsVideo: true }] });
    const items = [
      row("g", "gambar", { title: long, slideId: "s1" }),
      row("t", "teks", { title: long, body: "Mohon perhatikan papan ruang karena jadwal rapat bulanan pindah ke lantai dua mulai pekan depan sampai ada pemberitahuan berikutnya dari panitia.", showFrom: "2026-12-01", showUntil: "2026-12-10", timeFrom: "08:00", timeUntil: "17:00", screenIds: ["lobi"] }),
      row("v", "video", { title: long, body: "FWN1B1B7Gu8" }),
    ];
    const { container } = show({ ...data, items });
    keep("daftar-panjang", container);
    const rows = within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem");
    expect(rows[0].textContent).toContain(long);
    expect(rows[1].textContent).toContain("Pantry Lantai Dua Gedung Sebelah Timur Dekat Ruang Rapat Besar");
    expect(rows[1].textContent).toContain("sampai ada pemberitahuan berikutnya dari panitia.");
    const sheet = readFileSync("src/components/admin/tv/tv-playlist.module.css", "utf8");
    expect(sheet).not.toMatch(/text-overflow:\s*ellipsis/);
    expect(sheet).not.toMatch(/line-clamp/);
  });
});

describe("a welcome set by hand (Edit lanjutan)", () => {
  const reply = (data: unknown) => new Response(JSON.stringify({ ok: true, data, message: "Tersimpan." }), { status: 200, headers: { "Content-Type": "application/json" } });
  const sent = (fetch: ReturnType<typeof vi.fn>) => fetch.mock.calls.map(([url, init]) => [url as string, (init as RequestInit).method, JSON.parse((init as RequestInit).body as string)] as const);

  it("shows the two previews while a guest is typed, and sends the setting with the new welcome", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Sambutan tamu/ }));
    fireEvent.change(screen.getByLabelText("Nama tamu"), { target: { value: "Bu Elita Dwi W" } });
    const pane = within(screen.getByRole("dialog"));
    expect(pane.getByText("Edit lanjutan: letak dan ukuran tulisan")).toBeTruthy();
    // What is typed is drawn at once, on a TV lying down and on one standing up.
    for (const name of ["Tampilan Mendatar 16:9", "Tampilan Tegak 9:16"]) expect(pane.getByRole("img", { name }).querySelector("h1")?.textContent).toBe("Bu Elita Dwi W");
    fireEvent.change(pane.getByLabelText("Naik / turun"), { target: { value: "-5" } });
    fireEvent.change(pane.getByLabelText("Ukuran tulisan"), { target: { value: "110" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah sambutan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][1]).toBe("POST");
    expect(sent(fetch)[0][2]).toMatchObject({ kind: "tamu", title: "Bu Elita Dwi W", shift: -5, scale: 110 });
  });

  it("sends nothing of it for a new welcome left at the layout's own setting", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Sambutan tamu/ }));
    fireEvent.change(screen.getByLabelText("Nama tamu"), { target: { value: "Contoh Tiga" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah sambutan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const body = sent(fetch)[0][2] as Record<string, unknown>;
    expect(body).not.toHaveProperty("shift");
    expect(body).not.toHaveProperty("scale");
  });

  it("lets a birthday row keep the team's own card or take the signage card, and sends the card only when it changed", async () => {
    const data = admin();
    const items = [...data.items!, row("u", "ultah", { title: "Contoh Lima", call: "Bu Lima", date: "2026-11-11" }), row("v", "ultah", { title: "Contoh Enam", call: "Pak Enam", date: "2026-11-12", card: "baru" })];
    const fetch = vi.fn(async () => reply({ ...data, items }));
    vi.stubGlobal("fetch", fetch);
    show({ ...data, items });
    // The old card is what a row has until it is changed.
    fireEvent.click(screen.getByRole("button", { name: "Atur Contoh Lima" }));
    let sheet = within(screen.getByRole("dialog", { name: "Contoh Lima" }));
    expect((sheet.getByRole("radio", { name: /Kartu lama/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][2]).not.toHaveProperty("card");
    cleanup();
    show({ ...data, items });
    fireEvent.click(screen.getByRole("button", { name: "Atur Contoh Lima" }));
    sheet = within(screen.getByRole("dialog", { name: "Contoh Lima" }));
    fireEvent.click(sheet.getByRole("radio", { name: /Kartu baru/ }));
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(sent(fetch)[1][2]).toMatchObject({ card: "baru" });
    cleanup();
    show({ ...data, items });
    fireEvent.click(screen.getByRole("button", { name: "Atur Contoh Enam" }));
    expect((within(screen.getByRole("dialog", { name: "Contoh Enam" })).getByRole("radio", { name: /Kartu baru/ }) as HTMLInputElement).checked).toBe(true);
  });

  it("opens in a row's sheet with what it has, and saves only what was changed", async () => {
    const data = admin();
    const items = data.items!.map(item => (item.id === "d" ? { ...item, shift: -4, scale: 100 } : item));
    const fetch = vi.fn(async () => reply({ ...data, items }));
    vi.stubGlobal("fetch", fetch);
    show({ ...data, items });
    fireEvent.click(screen.getByRole("button", { name: "Atur Contoh Satu" }));
    const sheet = within(screen.getByRole("dialog", { name: "Contoh Satu" }));
    expect((sheet.getByLabelText("Naik / turun") as HTMLInputElement).value).toBe("-4");
    expect(sheet.getByRole("img", { name: "Tampilan Tegak 9:16" }).querySelector("h1")?.textContent).toBe("Contoh Satu");
    fireEvent.change(sheet.getByLabelText("Ukuran tulisan"), { target: { value: "120" } });
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const [url, method, body] = sent(fetch)[0];
    expect(method).toBe("PATCH");
    expect(url).toContain("/d");
    expect(body).toMatchObject({ scale: 120 });
    // The up/down was not touched, so it is not sent again.
    expect(body).not.toHaveProperty("shift");
  });

  it("gives a welcome fed by visits an example to draw, and a sheet for a text no such setting", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Atur Sambutan tamu" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText("Edit lanjutan: letak dan ukuran tulisan")).toBeTruthy();
    expect(sheet.getByRole("img", { name: "Tampilan Mendatar 16:9" }).querySelector("h1")?.textContent).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Batal" }));
    fireEvent.click(screen.getByRole("button", { name: /^Atur Rapat bulanan/ }));
    expect(screen.queryByText("Edit lanjutan: letak dan ukuran tulisan")).toBeNull();
  });
});

describe("a countdown in the playlist", () => {
  const AT = "2026-11-10T14:00:00+07:00";
  const reply = (data: unknown) => new Response(JSON.stringify({ ok: true, data, message: "Tersimpan." }), { status: 200, headers: { "Content-Type": "application/json" } });
  const sent = (fetch: ReturnType<typeof vi.fn>) => fetch.mock.calls.map(([url, init]) => [url as string, (init as RequestInit).method, JSON.parse((init as RequestInit).body as string)] as const);
  const countdown = (more: Partial<TvAdminItem> = {}) => row("h", "hitung_mundur", { title: "Rapat Direksi", body: "Ruang Nagapadma", at: AT, ...more });

  it("is added as a timer kept in a corner, and the minutes are sent as they are", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Hitung mundur/ }));
    const add = screen.getByRole("button", { name: "Tambah hitung mundur" }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Nama rapat atau acara"), { target: { value: "Istirahat siang" } });
    expect(screen.getByRole("dialog").querySelector("svg[viewBox='0 0 160 90']")?.textContent).toContain("Istirahat siang");
    // A clock time needs its hour; a timer needs minutes in range.
    expect(add.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /^Timer/ }));
    fireEvent.change(screen.getByLabelText("Berapa menit lagi"), { target: { value: "0" } });
    expect(add.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "30 menit" }));
    expect((screen.getByLabelText("Berapa menit lagi") as HTMLInputElement).value).toBe("30");
    expect(add.disabled).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: /^Tetap di sudut layar/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Kanan bawah" }));
    fireEvent.click(add);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][1]).toBe("POST");
    expect(sent(fetch)[0][2]).toEqual({ kind: "hitung_mundur", title: "Istirahat siang", body: "", minutes: 30, pin: true, corner: "kanan-bawah" });
  });

  it("is added to a clock time as one instant in WIB", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Hitung mundur/ }));
    fireEvent.change(screen.getByLabelText("Nama rapat atau acara"), { target: { value: "Rapat Direksi" } });
    expect((screen.getByLabelText("Tanggal") as HTMLInputElement).value).toBe("2026-11-10");
    fireEvent.change(screen.getByLabelText("Jam (WIB)"), { target: { value: "14:00" } });
    fireEvent.change(screen.getByLabelText("Catatan (boleh kosong)"), { target: { value: "Ruang Nagapadma" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah hitung mundur" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][2]).toEqual({ kind: "hitung_mundur", title: "Rapat Direksi", body: "Ruang Nagapadma", at: AT, pin: false });
  });

  it("opens with its target and how it shows, and saves only what was changed", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [countdown()] }));
    const rowText = within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem")[0].textContent;
    expect(rowText).toContain("Sampai Selasa, 10 November · 14.00 WIB · Ruang Nagapadma");
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Direksi" }));
    const sheet = within(screen.getByRole("dialog"));
    expect((sheet.getByLabelText("Tanggal") as HTMLInputElement).value).toBe("2026-11-10");
    expect((sheet.getByLabelText("Jam (WIB)") as HTMLInputElement).value).toBe("14:00");
    expect((sheet.getByRole("radio", { name: /^Tayangan/ }) as HTMLInputElement).checked).toBe(true);
    // Nothing about the countdown changed: nothing of it is sent.
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][2]).not.toHaveProperty("at");
    expect(sent(fetch)[0][2]).not.toHaveProperty("pin");
    expect(sent(fetch)[0][2]).not.toHaveProperty("corner");
  });

  it("moves its target by a timer button and can be kept in a corner", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [countdown()] }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Direksi" }));
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByRole("button", { name: "15 menit dari sekarang" }));
    fireEvent.click(sheet.getByRole("radio", { name: /^Tetap di sudut layar/ }));
    // Kept in a corner it is not in the loop, so it has no time on screen to pick.
    expect(sheet.queryByLabelText("Lama tayang")).toBeNull();
    fireEvent.click(sheet.getByRole("radio", { name: "Kanan bawah" }));
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const body = sent(fetch)[0][2] as Record<string, unknown>;
    expect(body.at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+07:00$/);
    expect(body.at).not.toBe(AT);
    expect(body).toMatchObject({ pin: true, corner: "kanan-bawah" });
  });

  it("is added with the hourglass look", async () => {
    const fetch = vi.fn(async () => reply(admin()));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tambah tayangan" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Hitung mundur/ }));
    fireEvent.change(screen.getByLabelText("Nama rapat atau acara"), { target: { value: "Rapat Direksi" } });
    fireEvent.change(screen.getByLabelText("Jam (WIB)"), { target: { value: "14:00" } });
    expect((screen.getByRole("radio", { name: /^Digital/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /^Jam pasir dengan angka/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tambah hitung mundur" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][2]).toMatchObject({ kind: "hitung_mundur", style: "jam_pasir" });
  });

  it("changes its look and lets go of its background picture", async () => {
    const fetch = vi.fn(async () => reply(admin({ items: [countdown({ style: "analog", slideId: "s1" })] })));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [countdown({ style: "analog", slideId: "s1" })] }));
    const rowText = within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem")[0].textContent;
    expect(rowText).toContain("Jam analog");
    expect(rowText).toContain("Dengan gambar latar");
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Direksi" }));
    const sheet = within(screen.getByRole("dialog"));
    expect((sheet.getByRole("radio", { name: /^Jam analog/ }) as HTMLInputElement).checked).toBe(true);
    expect(sheet.getByRole("button", { name: "Ganti gambar latar" })).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "Hapus gambar latar" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0]).toEqual(["/api/admin/wam/tv/items/h", "PATCH", { removeBackground: true }]);
    fireEvent.click(sheet.getByRole("radio", { name: /^Digital/ }));
    fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(sent(fetch)[1][2]).toMatchObject({ style: "digital" });
  });

  it("cannot be saved without its day and its time", () => {
    show(admin({ items: [countdown({ at: undefined })] }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Rapat Direksi" }));
    const sheet = within(screen.getByRole("dialog"));
    expect((sheet.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(sheet.getByLabelText("Tanggal"), { target: { value: "2026-11-11" } });
    fireEvent.change(sheet.getByLabelText("Jam (WIB)"), { target: { value: "09:30" } });
    expect((sheet.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("a picture's sound in the playlist", () => {
  const reply = (data: unknown, message = "Tersimpan.") => new Response(JSON.stringify({ ok: true, data, message }), { status: 200, headers: { "Content-Type": "application/json" } });
  const sent = (fetch: ReturnType<typeof vi.fn>) => fetch.mock.calls.map(([url, init]) => [url as string, (init as RequestInit).method, JSON.parse((init as RequestInit).body as string)] as const);
  const picture = (more: Partial<TvAdminItem> = {}) => row("p", "gambar", { title: "Poster", slideId: "s1", ...more });
  const file = (name: string, type: string, size?: number) => { const made = new File(["ID3"], name, { type }); if (size) Object.defineProperty(made, "size", { value: size }); return made; };
  /** Press the sheet's button for a sound (it opens the browser's file picker, which names the row), then pick a file. */
  const choose = (made: File) => { fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^(Tambah|Ganti) suara$/ })); fireEvent.change(screen.getByTestId("berkas-suara"), { target: { files: [made] } }); };

  it("is offered on a picture row and on no template or video", () => {
    const rows = { Poster: picture(), "Kalender hari ini": row("a", "kalender_hari"), "Annual Meeting 2025": row("f", "video", { title: "Annual Meeting 2025", body: "FWN1B1B7Gu8" }), "Rapat bulanan": row("e", "teks", { title: "Rapat bulanan" }), "Peringkat WLM": row("r", "peringkat") };
    for (const [name, item] of Object.entries(rows)) {
      const { unmount } = show(admin({ items: [item] }));
      fireEvent.click(screen.getByRole("button", { name: `Atur ${name}` }));
      expect(within(screen.getByRole("dialog")).queryByText("Suara gambar") !== null, name).toBe(name === "Poster");
      unmount();
    }
  });

  it("says what a picture without sound can take, and what a TV does with it", () => {
    show(admin({ items: [picture()] }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Poster" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByRole("button", { name: "Tambah suara" })).toBeTruthy();
    expect(sheet.queryByRole("button", { name: "Hapus suara" })).toBeNull();
    expect(sheet.getByText(/MP3, M4A, OGG, atau WAV, paling besar 20 MB/)).toBeTruthy();
    expect(sheet.getByText(/TV lama \(alamat \/lite\), menampilkan gambar tanpa suara/)).toBeTruthy();
  });

  it("is sent to storage in two steps and kept with the picture", async () => {
    const fetch = vi.fn(async (url: string) => url.endsWith("/audio/start") ? reply({ key: "pra-wam/tv/audio-x.mp3", uploadUrl: "https://r2.test/put", token: "1.abc" }) : reply(admin({ items: [picture({ audioName: "Lagu Kantor" })] }), "Suara tersimpan di gambar ini."));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [picture()] }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Poster" }));
    const made = file("Lagu_Kantor.mp3", "audio/mpeg");
    choose(made);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(sent(fetch)[0]).toEqual([expect.stringMatching(/\/audio\/start$/), "POST", { itemId: "p", mime: "audio/mpeg", size: made.size }]);
    expect(vi.mocked(putFile)).toHaveBeenCalledWith("https://r2.test/put", made, "audio/mpeg", expect.any(Function));
    expect(sent(fetch)[1]).toEqual([expect.stringMatching(/\/audio\/confirm$/), "POST", { itemId: "p", mime: "audio/mpeg", size: made.size, key: "pra-wam/tv/audio-x.mp3", token: "1.abc", name: "Lagu Kantor" }]);
    const sheet = within(screen.getByRole("dialog"));
    expect(await sheet.findByText("Lagu Kantor")).toBeTruthy();
    expect(sheet.getByRole("button", { name: "Ganti suara" })).toBeTruthy();
    expect(sheet.getByRole("button", { name: "Hapus suara" })).toBeTruthy();
  });

  it("names the row's sound in its line, and takes it away with one press", async () => {
    const fetch = vi.fn(async () => reply(admin({ items: [picture()] })));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [picture({ audioName: "Lagu Kantor" })] }));
    expect(within(screen.getByRole("list", { name: "Tayangan, urut tayang" })).getAllByRole("listitem")[0].textContent).toContain("Dengan suara");
    fireEvent.click(screen.getByRole("button", { name: "Atur Poster" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus suara" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch)[0][1]).toBe("PATCH");
    expect(sent(fetch)[0][2]).toEqual({ removeAudio: true });
  });

  it("refuses a file that is not a sound, or is over 20 MB, before anything is sent", async () => {
    const fetch = vi.fn(async () => reply({}));
    vi.stubGlobal("fetch", fetch);
    show(admin({ items: [picture()] }));
    fireEvent.click(screen.getByRole("button", { name: "Atur Poster" }));
    choose(file("catatan.txt", "text/plain"));
    expect(await screen.findByText("Pilih berkas suara MP3, M4A, OGG, atau WAV.")).toBeTruthy();
    choose(file("besar.mp3", "audio/mpeg", 21 * 1024 * 1024));
    expect(await screen.findByText("Berkas suara lebih dari 20 MB. Perkecil dulu.")).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
