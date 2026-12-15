import { describe, expect, it } from "vitest";
import { TV_BIRTHDAY_CARD, TV_WELCOME_ART, tvLitePath } from "@/lib/routes";
import { LITE_CARD_CSS } from "./tv-lite-card";
import { TV_DEFAULT_SETTINGS, weekOf, type TvEntry, type TvFeed, type TvPlayItem } from "./tv";
import { esc, liteAsk, liteIndex, liteItems, liteSeconds, mix, refreshSeconds, tvLiteHtml, tvLiteNotice, tvLiteResponse } from "./tv-lite";

const DATE = "2026-11-10";
const at = (time: string, date = DATE) => `${date}T${time}:00+07:00`;
const entry = (key: string, title: string, start: string, end: string, date = DATE): TvEntry =>
  ({ key: `${date}-${key}`, title, by: "SM - Contoh Satu", person: "Contoh Satu", dept: "Sales & Marketing", start, end, startsAt: at(start, date), endsAt: at(end, date) });

function feed(change: Partial<TvFeed> = {}, time = "10:15:20"): TvFeed {
  return {
    now: new Date(`${DATE}T${time}+07:00`).toISOString(), date: DATE,
    days: weekOf(DATE).map((date, index) => ({
      date,
      rooms: index > 4 ? [] : [
        { id: "a", name: "Nagapadma", entries: [entry("a1", "Appraisal 1-on-1", "09:00", "10:00", date), entry("a2", "Review <data> & \"angka\"", "10:00", "12:30", date)] },
        { id: "b", name: "Vasuki", entries: [entry("b1", "HOD Meeting", "14:00", "15:00", date)] },
      ],
    })),
    slides: [], settings: TV_DEFAULT_SETTINGS, look: "dream", ...change,
  };
}
const path = (item: string) => tvLitePath(null, item);
const row = (kind: TvPlayItem["kind"], change: Partial<TvPlayItem> = {}): TvPlayItem => ({ id: kind, kind, title: "", body: "", seconds: 20, ...change });
/** One of every kind of item, in the order an admin might put them. */
const everything: Partial<TvFeed> = {
  playlist: [
    row("sambutan", { design: "werkudara" }), row("tamu", { title: "Pak <Dewa>", body: "Selamat datang di kantor", design: "polos" }),
    row("kalender_hari"), row("kalender_minggu"), row("teks", { title: "Rapat bulanan", body: "Jumat\npukul 14.00" }),
    row("gambar", { id: "s1", title: "Poster", src: "/api/tv/image/s1" }), row("video", { body: "dQw4w9WgXcQ" }),
    row("ultah", { title: "Contoh Tiga", call: "Tiga", date: "2026-11-11", src: "/api/tv/image/f1", card: "baru" }), row("timeline"), row("pengumuman"),
  ],
  welcomes: [{ id: "v1", name: "PT Contoh & Rekan", greeting: "Selamat datang", note: "", hours: "10.00–12.00 WIB", place: "Kantor Werkudara", image: "https://example.test/sampul.jpg" }],
  timeline: [{ id: "a", title: "Appraisal", when: "28 Okt–20 Nov", hours: null, state: "berlangsung", color: 0, left: "berakhir 10 hari lagi" }],
  notes: [{ id: "n1", title: "Kumpul di lobi", body: "Pukul 08.30.", at: at("08:00") }],
};
const keyOf = (kind: string) => liteItems(feed(everything)).find(item => item.kind === kind)!.key;

describe("the lite board for old TV browsers", () => {
  it("is plain HTML for every kind of item: no script, and none of the CSS an old browser does not know", () => {
    const items = liteItems(feed(everything));
    expect(items.map(item => item.kind)).toEqual(["sambutan", "sambutan", "hari", "minggu", "teks", "gambar", "ultah", "timeline", "pengumuman"]);
    for (const item of items) {
      const html = tvLiteHtml(feed(everything), { ask: { s: item.key }, path });
      expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
      expect(html, item.kind).toContain(`data-item="${item.kind}"`);
      expect(html).not.toMatch(/<script|<iframe|<video|javascript:|\son[a-z]+=/i);
      expect(html).not.toMatch(/display:\s*grid|var\(--|[;{\s]gap:|color-mix|[;{\s]inset:|:has\(|:is\(|:where\(|clamp\(|\bdvh\b|cq[whi]\b|[;{\s]aspect-ratio:|rgb\(\d+ /);
      // The portrait rules are media queries on the screen's shape, which old browsers know.
      expect(html).not.toMatch(/@container|@supports/);
    }
  });

  it("plays the list in order, one item a load, each for its own time", () => {
    const html = tvLiteHtml(feed(everything), { ask: { s: keyOf("teks") }, path });
    expect(html).toContain(`<meta http-equiv="refresh" content="20;url=/tv/lite?s=${keyOf("gambar")}">`);
    // The video is passed over; after the last item the list starts again.
    expect(tvLiteHtml(feed(everything), { ask: { s: keyOf("gambar") }, path })).toContain(`url=/tv/lite?s=${keyOf("ultah")}`);
    expect(tvLiteHtml(feed(everything), { ask: { s: keyOf("pengumuman") }, path })).toContain(`url=/tv/lite?s=${liteItems(feed(everything))[0].key}`);
    expect(liteSeconds({ seconds: 3 })).toBe(8);
    expect(liteSeconds({ seconds: 25 })).toBe(25);
    expect(liteSeconds({ seconds: 120 })).toBe(60);
  });

  it("starts from the top for an address it does not know, and follows an address from before (?v=)", () => {
    const items = liteItems(feed(everything));
    expect(liteIndex(items, {})).toBe(0);
    expect(liteIndex(items, { s: "item-gone" })).toBe(0);
    expect(liteIndex(items, { v: "minggu" })).toBe(3);
    expect(liteIndex(items, { s: keyOf("teks"), v: "hari" })).toBe(4);
    expect(liteAsk("https://x.test/tv/lite?s=item-1&v=hari")).toEqual({ s: "item-1", v: "hari" });
  });

  it("welcomes a guest on the Werkudara sign, in the board's colours, or on the visit's photo", () => {
    const sign = tvLiteHtml(feed(everything), { ask: { s: keyOf("sambutan") }, path });
    expect(sign).toContain(`src="${TV_WELCOME_ART}"`);
    expect(sign).toContain('<span class="signLine">PT Contoh &amp; Rekan</span>');
    expect(sign).toContain("10.00–12.00 WIB");
    const typed = tvLiteHtml(feed(everything), { ask: { s: "item-tamu" }, path });
    expect(typed).toContain('<span class="signLine">Pak &lt;Dewa&gt;</span>');
    expect(typed).toContain("Selamat datang di kantor");
    const photo = tvLiteHtml(feed({ ...everything, playlist: [row("sambutan", { design: "foto" })] }), { ask: {}, path });
    expect(photo).toContain('src="https://example.test/sampul.jpg"');
  });

  it("fits the welcome sign and the birthday card whole on a portrait TV too, without script", () => {
    const sign = tvLiteHtml(feed(everything), { ask: { s: keyOf("sambutan") }, path });
    // Wider than 16:9: the sign is the screen's height; narrower (a portrait TV): its width.
    expect(sign).toContain(".signFrame{width:177.78vh;height:100vh;");
    expect(sign).toContain("@media (max-aspect-ratio:16/9){.signFrame{width:100vw;height:56.25vw;");
    const card = tvLiteHtml(feed(everything), { ask: { s: keyOf("ultah") }, path });
    // The signage birthday card is 16:9 too: the screen's height, or its width on a narrower screen.
    expect(card).toContain(".lbox{width:177.778vh;height:100vh;");
    expect(card).toContain("@media (max-aspect-ratio:16/9){.lbox{width:100vw;height:56.25vw;");
  });

  it("never cuts a long name or wish on the birthday card: a smaller size, no clamp", () => {
    const name = "Raden Mas Kusumawardhani Prasetyaningrum Wibisono Hadiningrat Surakarta Yogyakarta Mangkunegaran";
    const wish = Array.from({ length: 12 }, (_, index) => `Semoga tahun ke-${index + 1} membawa kesehatan, rezeki, dan kebahagiaan yang tidak ada habisnya bagi seluruh keluarga.`).join(" ").slice(0, 600);
    const feedOf = (title: string, body: string) => feed({ playlist: [row("ultah", { title, body, call: "Tiga", date: "2026-11-11", card: "baru" })] });
    const long = tvLiteHtml(feedOf(name, wish), { ask: {}, path });
    expect(long).toContain(esc(name));
    expect(long).toContain(esc(wish));
    expect(long).toMatch(/<h1 class="s3">/);
    expect(long).toMatch(/<p class="s3">Semoga/);
    // Nothing on the card is clipped: no line-clamp or ellipsis in its stylesheet (the box itself clips only what lies outside the screen).
    expect(LITE_CARD_CSS).not.toMatch(/line-clamp|text-overflow/);
    const usual = tvLiteHtml(feedOf("Contoh Tiga", ""), { ask: {}, path });
    expect(usual).toMatch(/<h1 class="s0">/);
  });

  it("fits the team's own birthday card whole on a portrait TV too", () => {
    const feedOf = feed({ playlist: [row("ultah", { title: "Contoh Tiga", call: "Tiga", date: "2026-11-11" })] });
    const card = tvLiteHtml(feedOf, { ask: {}, path });
    expect(card).toContain(".bdayCard{width:70.69vh;height:100vh;");
    expect(card).toContain("@media (max-aspect-ratio:1131/1600){.bdayCard{width:100vw;height:141.47vw;");
    expect(card).toContain(`src="${TV_BIRTHDAY_CARD}"`);
    expect(card).toContain("Happy Birthday Tiga");
  });

  it("never cuts a long name or wish on the team's own birthday card: lines, a smaller size, no clamp", () => {
    const name = "Raden Mas Kusumawardhani Prasetyaningrum Wibisono Hadiningrat Surakarta Yogyakarta Mangkunegaran";
    const wish = Array.from({ length: 12 }, (_, index) => `Semoga tahun ke-${index + 1} membawa kesehatan, rezeki, dan kebahagiaan yang tidak ada habisnya bagi seluruh keluarga.`).join(" ").slice(0, 600);
    const feedOf = (title: string, body: string) => feed({ playlist: [row("ultah", { title, body, call: "Tiga", date: "2026-11-11" })] });
    const long = tvLiteHtml(feedOf(name, wish), { ask: {}, path });
    expect(long).toContain('<span class="bdayLine">');
    expect(long).toMatch(/<h1 class="bdayName (mini|micro|kecil)">/);
    expect(long).toContain(esc(wish));
    expect(long).toMatch(/class="bdayWish w[1-9]\d*"/);
    // Nothing on the card is clipped: its rules have no line-clamp or hidden overflow (the card itself clips the picture).
    for (const rule of long.split("}").filter(one => /\.bday(Name|Wish|Line)/.test(one))) expect(rule).not.toMatch(/line-clamp|overflow:hidden/);
    const usual = tvLiteHtml(feedOf("Contoh Tiga", ""), { ask: {}, path });
    expect(usual).toMatch(/<h1 class="bdayName besar">/);
    expect(usual).toContain('class="bdayWish w0"');
  });

  it("draws the themed welcome and thanks with plain old-browser CSS, and the person in the silhouette's place", () => {
    const card = { theme: "corporate" as const, layout: "kolase2" as const, photos: [{ src: "/foto/a.jpg", x: 40, y: 30 }] };
    const thanks = tvLiteHtml(feed({ ...everything, playlist: [row("sambutan", { design: "werkudara" })], welcomes: [{ id: "w", name: "PT <Maju>", greeting: "Terima kasih", note: "Sampai jumpa.", hours: "", place: "", image: "", thanks: true, date: "9 Desember 2026", card }] }), { ask: {}, path });
    expect(thanks).toContain("/tv/kartu/corporate-kolase2-bawah.svg");
    expect(thanks).toContain("/tv/kartu/corporate-kolase2-atas.svg");
    expect(thanks).toContain('src="/foto/a.jpg" alt="" style="object-position:40% 30%"');
    expect(thanks).toContain("PT &lt;Maju&gt;");
    expect(thanks).toContain("Thank You");
    // Old browsers: no grid, no custom properties, no container units, no min().
    const css = thanks.slice(thanks.indexOf("<style"), thanks.indexOf("</style>"));
    expect(css).not.toMatch(/display:grid|var\(--|cqw|cqh|min\(|gap:|inset:/);
  });

  it("shows a text, a picture, a birthday, Timeline and the announcements", () => {
    const html = (kind: string) => tvLiteHtml(feed(everything), { ask: { s: keyOf(kind) }, path });
    expect(html("teks")).toContain("<h1>Rapat bulanan</h1>");
    expect(html("gambar")).toContain('<img src="/api/tv/image/s1" alt="Poster">');
    expect(html("ultah")).toMatch(/src="\/tv\/kartu\/ultah-(klasik|simetris|editorial)-bawah\.svg"/);
    expect(html("ultah")).toContain("Happy Birthday, Tiga");
    expect(html("ultah")).toContain('src="/api/tv/image/f1"');
    expect(html("timeline")).toContain("Sedang berlangsung · </em>berakhir 10 hari lagi");
    expect(html("pengumuman")).toContain("Kumpul di lobi");
  });

  it("shows today's rooms with the activity in progress marked, and the week next", () => {
    const html = tvLiteHtml(feed(), { ask: { v: "hari" }, path });
    expect(html).toContain("Jadwal ruang hari ini");
    expect(html).toContain("Selasa, 10 November 2026");
    expect(html).toContain("Nagapadma");
    expect(html).toContain("2 ruang dipakai · 3 jadwal · 1 sedang berlangsung");
    expect(html).toContain(">Berlangsung<");
    expect(html).toContain("10.15<span>WIB</span>");
    // Before the playlist's migration: the two calendars as the settings say, 20 seconds each.
    expect(html).toContain('<meta http-equiv="refresh" content="20;url=/tv/lite?s=minggu">');
  });

  it("shows the week, Monday to Friday, with today marked", () => {
    const html = tvLiteHtml(feed(), { ask: { s: "minggu" }, path });
    expect(html).toContain("Jadwal ruang minggu ini");
    expect(html).toContain("9 Nov – 13 November 2026");
    expect(html).toContain("15 jadwal minggu ini");
    for (const day of ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]) expect(html).toContain(`>${day}<`);
    expect(html).not.toContain(">Sabtu<");
    expect(html).toContain("<em>Hari ini</em>");
    expect(html).toContain(">Kini<");
    expect(html).toContain('content="20;url=/tv/lite?s=hari"');
  });

  it("escapes what people typed", () => {
    const html = tvLiteHtml(feed(), { ask: { s: "hari" }, path });
    expect(html).toContain("Review &lt;data&gt; &amp; &quot;angka&quot;");
    expect(html).not.toContain("<data>");
    expect(esc(`<a href="x">'b'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;b&#39;&lt;/a&gt;");
  });

  it("reloads itself just past each minute when the list has one item, and says so when it has none", () => {
    const one = tvLiteHtml(feed({ playlist: [row("tamu", { title: "Pak Dewa" })] }), { ask: {}, path });
    expect(one).toContain('<meta http-equiv="refresh" content="41">');
    expect(one).toContain('<span class="signLine">Pak Dewa</span>');
    const none = tvLiteHtml(feed({ playlist: [row("video", { body: "dQw4w9WgXcQ" })] }), { ask: {}, path });
    expect(none).toContain("Belum ada yang ditayangkan");
    expect(none).toContain('<meta http-equiv="refresh" content="41">');
    expect(tvLiteNotice("Jadwal belum bisa dibaca", "Dicoba lagi.")).toContain('<meta http-equiv="refresh" content="60">');
  });

  it("says so when no room is used", () => {
    const empty = feed({ days: weekOf(DATE).map(date => ({ date, rooms: [] })) });
    expect(tvLiteHtml(empty, { ask: { s: "hari" }, path })).toContain("Belum ada jadwal ruang hari ini");
    expect(tvLiteHtml(empty, { ask: { s: "minggu" }, path })).toContain("Belum ada jadwal ruang minggu ini");
  });

  it("follows the theme and mode picked for the TVs", () => {
    expect(tvLiteHtml(feed(), { path })).toContain("background-color:#0a0f2e");
    expect(tvLiteHtml(feed({ look: "werkudara" }), { path })).toContain("background-color:#0e1117");
    expect(tvLiteHtml(feed({ settings: { ...TV_DEFAULT_SETTINGS, mode: "light" } }), { path })).toContain("background-color:#fbf7ee");
  });

  it("reloads just past the next whole minute", () => {
    expect(refreshSeconds("2026-11-10T03:15:00.000Z")).toBe(61);
    expect(refreshSeconds("2026-11-10T03:15:59.000Z")).toBe(2);
    expect(refreshSeconds("2026-11-10T03:15:20.400Z")).toBe(41);
  });

  it("mixes colours as color-mix would", () => {
    expect(mix("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mix("#ff0000", "#0000ff", 1)).toBe("#ff0000");
  });

  it("is answered as HTML that no cache keeps", async () => {
    const response = tvLiteResponse("<p>x</p>", 503);
    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe("<p>x</p>");
  });

  it("has an address for every TV and for one", () => {
    expect(tvLitePath()).toBe("/tv/lite");
    expect(tvLitePath(null, "minggu")).toBe("/tv/lite?s=minggu");
    expect(tvLitePath("lobi", "item-1-v 2")).toBe("/tv/lobi/lite?s=item-1-v%202");
  });
});

describe("a video on the board for old TVs", () => {
  const video = (more: Record<string, unknown> = {}) => ({ id: "v1", kind: "video" as const, title: "Profil", body: "", seconds: 15, src: "/api/tv/video/v1", length: 95, ...more });
  const text = { id: "t1", kind: "teks" as const, title: "Info", body: "Halo", seconds: 10 };
  const path = (key: string) => `/tv/lite?s=${key}`;

  it("plays a file whose length is known, and passes over a YouTube video or a file without one", () => {
    expect(liteItems(feed({ playlist: [video(), text] })).map(item => item.kind)).toEqual(["video", "teks"]);
    expect(liteItems(feed({ playlist: [video({ length: undefined }), text] })).map(item => item.kind)).toEqual(["teks"]);
    expect(liteItems(feed({ playlist: [video({ src: undefined, body: "dQw4w9WgXcQ" }), text] })).map(item => item.kind)).toEqual(["teks"]);
  });

  it("stays on it for its length and a moment to start, silent unless the row and the TV say sound", () => {
    const silent = tvLiteHtml(feed({ playlist: [video(), text] }), { ask: {}, path });
    expect(silent).toContain('<video src="/api/tv/video/v1" autoplay muted playsinline');
    expect(silent).toMatch(/http-equiv="refresh" content="99;url=\/tv\/lite\?s=/);
    expect(silent).not.toMatch(/<script|<iframe/i);
    const loud = tvLiteHtml(feed({ playlist: [video({ sound: true }), text] }), { ask: {}, path });
    expect(loud).toContain('<video src="/api/tv/video/v1" autoplay playsinline');
    expect(loud).toContain('data-sound="true"');
  });

  it("plays it over and over when it is alone in the list", () => {
    const alone = tvLiteHtml(feed({ playlist: [video()] }), { ask: {}, path });
    expect(alone).toContain(" loop ");
    expect(alone).toContain('http-equiv="refresh" content="99"');
  });
});

describe("a video's name on the board for old TVs", () => {
  const video = (more: Record<string, unknown> = {}) => ({ id: "v1", kind: "video" as const, title: "Profil", body: "", seconds: 15, src: "/api/tv/video/v1", length: 95, ...more });
  const path = (key: string) => `/tv/lite?s=${key}`;

  it("writes it in a corner, going by itself after a few seconds unless the row says all through", () => {
    const first = tvLiteHtml(feed({ playlist: [video()] }), { ask: {}, path });
    expect(first).toContain('<p class="vtitle" data-mode="awal">Profil</p>');
    expect(first).toContain("chipaway .6s ease 6s");
    expect(tvLiteHtml(feed({ playlist: [video({ titleShow: "terus" })] }), { ask: {}, path })).toContain('data-mode="terus">Profil</p>');
    expect(tvLiteHtml(feed({ playlist: [video({ titleShow: "tidak" })] }), { ask: {}, path })).not.toContain('class="vtitle"');
    expect(tvLiteHtml(feed({ playlist: [video({ title: "" })] }), { ask: {}, path })).not.toContain('class="vtitle"');
  });

  it("leaves out anything a name could use to run a script", () => {
    const html = tvLiteHtml(feed({ playlist: [video({ title: "<img src=x onerror=alert(1)>" })] }), { ask: {}, path });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("the ranking on the board for old TVs", () => {
  it("is passed over: its podium and its scrolling list need a newer browser", () => {
    const rank = { title: "Peringkat", race: "Balapan Desember", left: "Sisa 29 hari", champion: null, rows: [{ rank: 1, name: "Contoh Satu", department: "SM", points: 900, photo: null }] };
    const text = { id: "t1", kind: "teks" as const, title: "Info", body: "Halo", seconds: 10 };
    const items = liteItems(feed({ playlist: [{ id: "p", kind: "peringkat" as const, title: "", body: "", seconds: 30 }, text], rank }));
    expect(items.map(item => item.kind)).toEqual(["teks"]);
  });
});

describe("the welcome sign on the board for old TVs", () => {
  const sambutan = (more: Record<string, unknown> = {}) => ({ id: "t", kind: "tamu" as const, title: "Bapak Ryo Panintama Yuniar Putra", body: "BCA Insurance", seconds: 15, design: "werkudara", ...more });
  const path = (key: string) => `/tv/lite?s=${key}`;

  it("breaks a long name so that no word is left alone below, writes the company larger, and in Optima's kin", () => {
    const html = tvLiteHtml(feed({ playlist: [sambutan()] }), { ask: {}, path });
    expect(html).toContain('<span class="signLine">Bapak Ryo Panintama</span> <span class="signLine">Yuniar Putra</span>');
    expect(html).toContain('<p class="besar">BCA Insurance</p>');
    expect(html).toMatch(/\.signText p\{margin-top:[0-9.]+vh;font-size:3\.4\*?[0-9.]*vh\}|\.signText p\{margin-top:[0-9.]+vh;font-size:[0-9.]+vh\}/);
    expect(html).toContain("Optima");
    expect((html.match(/\.(?:signText|signLine)[^{]*\{[^}]*\}/g) ?? []).join("")).not.toContain("line-clamp");
  });

  it("moves the words up or down and sets their size as the admin did, and says nothing of it when it is the layout's own", () => {
    const own = tvLiteHtml(feed({ playlist: [sambutan({ title: "Bu Elita Dwi W", body: "", shift: -6, scale: 110 })] }), { ask: {}, path });
    expect(own).toContain('style="top:38%;bottom:29%"');
    expect(own).toMatch(/<style>\.signFrame\{[^<]*\.signText h1\{font-size:/);
    const plain = tvLiteHtml(feed({ playlist: [sambutan()] }), { ask: {}, path });
    expect(plain).toContain('style="top:44%;bottom:23%"');
    expect(plain).not.toMatch(/<style>\.signFrame/);
  });

  it("holds the words inside the sign's middle: a name that fills it is not moved, whatever was set", () => {
    const full = tvLiteHtml(feed({ playlist: [sambutan({ shift: -15 })] }), { ask: {}, path });
    expect(full).toContain('style="top:44%;bottom:23%"');
    const short = tvLiteHtml(feed({ playlist: [sambutan({ title: "Bu Elita Dwi W", body: "", shift: -15 })] }), { ask: {}, path });
    expect(short).toContain('style="top:34%;bottom:33%"');
  });
});

describe("a countdown on the board for old TVs", () => {
  const at = "2026-11-10T14:00:00+07:00";
  const count = { id: "h", kind: "hitung_mundur" as const, title: "Rapat <Direksi>", body: "Ruang Nagapadma", seconds: 20, at };

  it("is a slide with the time left in days, hours and minutes, and no seconds that would be stale", () => {
    const html = tvLiteHtml(feed({ playlist: [count] }), { ask: {}, path });
    expect(html).toContain("Rapat &lt;Direksi&gt;");
    expect(html).toContain("Ruang Nagapadma");
    expect(html).toContain("<strong>03</strong><span>jam</span>");
    expect(html).toContain("<strong>44</strong><span>menit</span>");
    expect(html).not.toContain("detik");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/display:\s*grid|var\(--|\bgap:|\binset:/);
  });
  it("lays the digits over the countdown's own picture, whatever its look on newer TVs", () => {
    const html = tvLiteHtml(feed({ playlist: [{ ...count, style: "analog", src: "/tv/lobi/gambar/latar" }] }), { ask: {}, path });
    expect(html).toContain('<img class="tmBg" src="/tv/lobi/gambar/latar" alt="">');
    expect(html).toContain('class="timer tmOver"');
    expect(html).toContain("<strong>03</strong><span>jam</span>");
    expect(html).not.toMatch(/display:\s*grid|var\(--|\bgap:|\binset:/);
  });
  it("says Waktunya when the time has come", () => {
    const html = tvLiteHtml(feed({ playlist: [{ ...count, at: "2026-11-10T10:00:00+07:00" }] }), { ask: {}, path });
    expect(html).toContain("Waktunya");
    expect(html).not.toContain("tmUnits\"");
  });
  it("keeps a countdown kept in a corner over every item, in the corner it was given", () => {
    const html = tvLiteHtml(feed({
      playlist: [{ id: "t", kind: "teks", title: "Info", body: "Halo", seconds: 10 }],
      timers: [{ id: "k1", title: "Rapat <Direksi>", note: "", at, corner: "kanan-bawah" }, { id: "k2", title: "Istirahat", note: "", at: "2026-11-10T10:45:00+07:00", corner: "kiri-bawah" }],
    }), { ask: {}, path });
    expect(html).toContain("<h1>Info</h1>");
    expect(html).toMatch(/<div class="pins pinsR"><div class="pin"><p class="pinTitle">Rapat &lt;Direksi&gt;<\/p><p class="pinTime">3 jam 44 menit lagi<\/p>/);
    expect(html).toMatch(/<div class="pins pinsL"><div class="pin"><p class="pinTitle">Istirahat<\/p><p class="pinTime">29 menit lagi<\/p>/);
    expect(html.indexOf("pinsL")).toBeLessThan(html.indexOf("</body>"));
  });
  it("also shows over an empty list", () => {
    const html = tvLiteHtml(feed({ playlist: [], timers: [{ id: "k1", title: "Istirahat", note: "", at, corner: "kiri-bawah" }] }), { ask: {}, path });
    expect(html).toContain("Belum ada yang ditayangkan");
    expect(html).toContain("pinTitle\">Istirahat");
  });
});
