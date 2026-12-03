import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TV_WELCOME_ART } from "@/lib/routes";
import { BirthdaySlide, TvLoader, VideoSlide, WelcomeSlide } from "./TvTemplates";

afterEach(cleanup);

const visit = { id: "v1", name: "PT Contoh Dua Sejahtera", greeting: "Selamat datang di Werkudara", note: "", hours: "10.00–12.00 WIB", place: "Kantor Werkudara", image: "https://example.com/sampul.webp" };
const typed = { id: "t1", name: "Contoh Satu", greeting: "Selamat datang", note: "Terima kasih sudah berkunjung ke kantor kami.", hours: "", place: "", image: "" };

/** With TV_PLAYLIST_HTML set to a folder, the slide is also written there as plain HTML with the board's stylesheet, to look at in a browser. */
function keep(name: string, container: HTMLElement) {
  const folder = process.env.TV_PLAYLIST_HTML;
  if (!folder) return;
  const sheet = readFileSync("src/components/tv/tv.module.css", "utf8");
  const html = container.innerHTML.replace(/_([A-Za-z][A-Za-z0-9]*)_[0-9a-f]{6}(?=[ "])/g, "$1");
  writeFileSync(`${folder}/${name}.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title><style>${sheet}</style></head>`
    + `<body style="margin:0;font-family:system-ui,sans-serif"><main class="board" data-orientation="mendatar" style="position:relative;width:100vw;height:100vh;overflow:hidden;--u:1vmin;--tv-display:Georgia,serif;--bd-serif:Georgia,serif">${html}</main>`
    + `<script>const b=document.querySelector("main");const o=()=>{b.dataset.orientation=innerWidth>=innerHeight?"mendatar":"tegak"};o();addEventListener("resize",o)</script></body></html>`);
}

describe("the welcome slide", () => {
  it("writes the guest's name, hours and place on the Werkudara sign", () => {
    const { container } = render(<WelcomeSlide welcome={visit} design="werkudara" />);
    expect(screen.getByRole("heading", { name: "PT Contoh Dua Sejahtera" })).toBeTruthy();
    expect((screen.getByRole("img", { name: /Welcome/ }) as HTMLImageElement).getAttribute("src")).toBe(TV_WELCOME_ART);
    expect(container.textContent).toContain("10.00–12.00 WIB");
    expect(container.textContent).toContain("Kantor Werkudara");
    // The sign says WELCOME itself, and never shows the visit's cover photo.
    expect(container.textContent).not.toContain("Selamat datang");
    expect(container.querySelector(`img[src="${visit.image}"]`)).toBeNull();
    keep("sambutan-werkudara", container);
  });

  it("writes a typed welcome's greeting under the name on the sign", () => {
    const { container } = render(<WelcomeSlide welcome={typed} design="werkudara" />);
    expect(container.textContent).toContain("Terima kasih sudah berkunjung ke kantor kami.");
    keep("sambutan-ketik", container);
  });

  it("puts the cover photo behind the words only in the photo design", () => {
    const photo = render(<WelcomeSlide welcome={visit} design="foto" />);
    expect(photo.container.querySelector(`img[src="${visit.image}"]`)).toBeTruthy();
    expect(photo.container.textContent).toContain("Selamat datang di Werkudara");
    cleanup();
    const plain = render(<WelcomeSlide welcome={visit} design="polos" />);
    expect(plain.container.querySelector("img")).toBeNull();
    expect(plain.container.textContent).toContain("PT Contoh Dua Sejahtera");
  });
});

describe("the welcome sign's name and company", () => {
  const long = { ...typed, name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance" };
  const lines = (container: HTMLElement) => [...container.querySelectorAll("h1 > span")].map(line => line.textContent);

  it("breaks a long name so that no word is left alone below, and keeps it one heading", () => {
    const { container } = render(<WelcomeSlide welcome={long} design="werkudara" />);
    expect(lines(container)).toEqual(["Bapak Ryo Panintama", "Yuniar Putra"]);
    expect(screen.getByRole("heading", { name: "Bapak Ryo Panintama Yuniar Putra" })).toBeTruthy();
    const heading = container.querySelector("h1")!;
    expect(heading.getAttribute("data-size")).toBe("besar");
    expect(heading.hasAttribute("data-wrap")).toBe(false);
    // The company is its own line, in the larger size while it is short.
    expect(container.querySelector("p")?.textContent).toBe("BCA Insurance");
    expect(container.querySelector("p")?.getAttribute("data-size")).toBe("besar");
    keep("sambutan-nama-panjang", container);
  });

  it("sets the name smaller when the hours and place need the room, and never cuts it", () => {
    const { container } = render(<WelcomeSlide welcome={{ ...long, hours: "10.00–12.00 WIB", place: "Kantor Werkudara" }} design="werkudara" />);
    expect(container.querySelector("h1")?.getAttribute("data-size")).not.toBe("besar");
    expect(lines(container).join(" ")).toBe("Bapak Ryo Panintama Yuniar Putra");
  });

  it("wraps a single endless word rather than cutting it", () => {
    const word = "x".repeat(80);
    const { container } = render(<WelcomeSlide welcome={{ ...typed, name: word }} design="werkudara" />);
    expect(container.querySelector("h1")?.getAttribute("data-wrap")).toBe("true");
    expect(container.querySelector("h1")?.textContent).toBe(word);
  });

  it("breaks the other designs' names for the width the screen has: fewer letters a line on one standing up", () => {
    const wide = render(<WelcomeSlide welcome={{ ...visit, name: long.name }} design="polos" />);
    expect(wide.container.querySelector("h1")?.getAttribute("style")).toContain("11");
    cleanup();
    const tall = render(<WelcomeSlide welcome={{ ...visit, name: long.name }} design="polos" width={82} />);
    expect(lines(tall.container)).toEqual(["Bapak Ryo Panintama", "Yuniar Putra"]);
    // A smaller size than on a screen lying down, as its lines are shorter.
    expect(tall.container.querySelector("h1")?.getAttribute("style")).not.toBe(wide.container.querySelector("h1")?.getAttribute("style"));
  });

  it("breaks the other designs' names the same way", () => {
    const { container } = render(<WelcomeSlide welcome={{ ...visit, name: long.name }} design="polos" />);
    expect(lines(container)).toEqual(["Bapak Ryo Panintama", "Yuniar Putra"]);
  });
});

describe("the welcome sign set by hand (Edit lanjutan)", () => {
  const own = (container: HTMLElement) => container.querySelector("h1")!.parentElement as HTMLElement;

  it("carries no setting of its own when none is set", () => {
    const { container } = render(<WelcomeSlide welcome={typed} design="werkudara" />);
    expect(own(container).style.getPropertyValue("--shift")).toBe("0");
    expect(own(container).style.getPropertyValue("--scale")).toBe("1");
  });

  it("moves the words up or down and sets their size through two plain numbers, for the sign and for the other designs", () => {
    const sign = render(<WelcomeSlide welcome={typed} design="werkudara" shift={-4} scale={110} />);
    expect(own(sign.container).style.getPropertyValue("--shift")).toBe("-4");
    expect(own(sign.container).style.getPropertyValue("--scale")).toBe("1.1");
    cleanup();
    const plain = render(<WelcomeSlide welcome={visit} design="polos" shift={8} scale={90} />);
    expect(own(plain.container).style.getPropertyValue("--shift")).toBe("8");
    expect(own(plain.container).style.getPropertyValue("--scale")).toBe("0.9");
  });

  it("breaks a name sooner at a larger size, so it still never runs past the sign", () => {
    const welcome = { ...typed, name: "Bu Elita Dwi Wulandari Sari", note: "" };
    const normal = render(<WelcomeSlide welcome={welcome} design="werkudara" />);
    const normalLines = [...normal.container.querySelectorAll("h1 > span")].map(line => line.textContent);
    cleanup();
    const larger = render(<WelcomeSlide welcome={welcome} design="werkudara" scale={120} />);
    const largerLines = [...larger.container.querySelectorAll("h1 > span")].map(line => line.textContent);
    expect(largerLines.join(" ")).toBe(welcome.name);
    expect(largerLines.length).toBeGreaterThanOrEqual(normalLines.length);
    expect(largerLines.every((line, index) => index === 0 || line!.includes(" "))).toBe(true);
  });

  it("holds the words within the room the sign leaves them, so a long name is not moved over its picture", () => {
    const full = render(<WelcomeSlide welcome={{ ...typed, name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance" }} design="werkudara" shift={-15} />);
    expect(own(full.container).style.getPropertyValue("--shift")).toBe("0");
    cleanup();
    const short = render(<WelcomeSlide welcome={{ ...typed, name: "Bu Elita Dwi W", note: "" }} design="werkudara" shift={-15} />);
    expect(own(short.container).style.getPropertyValue("--shift")).toBe("-10");
    cleanup();
    // The other designs have no picture to keep clear of: the setting is kept as it is.
    expect(own(render(<WelcomeSlide welcome={visit} design="polos" shift={15} />).container).style.getPropertyValue("--shift")).toBe("15");
  });

  it("is drawn by its box, not by the screen, when contained (the admin's preview)", () => {
    const { container } = render(<WelcomeSlide welcome={typed} design="werkudara" contained />);
    expect(container.querySelector("section")?.hasAttribute("data-contained")).toBe(true);
    cleanup();
    expect(render(<WelcomeSlide welcome={typed} design="werkudara" />).container.querySelector("section")?.hasAttribute("data-contained")).toBe(false);
  });
});

describe("the waiting screen and videos", () => {
  it("says what is being made ready, with Werkudara's mark", () => {
    const { container } = render(<TvLoader note="Menyiapkan tayangan" />);
    expect(screen.getByRole("status").textContent).toBe("Menyiapkan tayangan");
    keep("tunggu", container);
  });

  it("covers a video file with the waiting screen until it plays, and mutes it by hand", () => {
    const { container } = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil" loop={false} onEnd={() => undefined} />);
    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video.muted).toBe(true);
    expect(video.hasAttribute("muted")).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("Menyiapkan video");
    expect(container.querySelector("section")?.getAttribute("data-playing")).toBe("false");
    fireEvent.playing(video);
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector("section")?.getAttribute("data-playing")).toBe("true");
  });

  it("moves on when a video file ends or cannot be played, but not when it is alone", () => {
    let ended = 0;
    const first = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil" loop={false} onEnd={() => { ended += 1; }} />);
    fireEvent.ended(first.container.querySelector("video")!);
    fireEvent.error(first.container.querySelector("video")!);
    expect(ended).toBe(2);
    cleanup();
    const alone = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil" loop onEnd={() => { ended += 1; }} />);
    fireEvent.error(alone.container.querySelector("video")!);
    expect(ended).toBe(2);
    expect(screen.getByRole("status").textContent).toBe("TV ini belum bisa memulai video sendiri");
  });

  it("plays a file with its sound when asked, and turns the sound on at one press where the browser refused", async () => {
    const { container } = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil" loop={false} sound onEnd={() => undefined} />);
    const video = container.querySelector("video") as HTMLVideoElement;
    // Asked for with sound first.
    expect(video.muted).toBe(false);
    expect(video.hasAttribute("muted")).toBe(false);
    expect(screen.queryByRole("note")).toBeNull();
    cleanup();

    // A browser that refuses sound nobody asked for by hand: the video plays silent and says how to turn it on.
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { return this.muted ? Promise.resolve() : Promise.reject(new Error("NotAllowedError")); };
    try {
      const refused = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil" loop={false} sound onEnd={() => undefined} />);
      const silent = refused.container.querySelector("video") as HTMLVideoElement;
      await Promise.resolve(); await Promise.resolve();
      expect(silent.muted).toBe(true);
      fireEvent.playing(silent);
      expect((await screen.findByRole("note")).textContent).toContain("Tekan OK di remote");
      fireEvent.keyDown(window, { key: "Enter" });
      expect(silent.muted).toBe(false);
      expect(screen.queryByRole("note")).toBeNull();
    } finally { HTMLMediaElement.prototype.play = play; }
  });

  it("puts the video's name in a corner once it plays: for a few seconds, all through, or never", () => {
    const show = (titleShow?: "awal" | "terus" | "tidak", title = "Profil Werkudara") => {
      const { container } = render(<VideoSlide video="" file="/api/tv/video/contoh" title={title} loop={false} titleShow={titleShow} onEnd={() => undefined} />);
      fireEvent.playing(container.querySelector("video")!);
      if (titleShow === "terus" && title.trim()) keep("video-judul", container);
      return container.querySelector("[data-title='video']") as HTMLElement | null;
    };
    // Not before it plays: the waiting screen is not covered by it.
    const waiting = render(<VideoSlide video="" file="/api/tv/video/contoh" title="Profil Werkudara" loop={false} onEnd={() => undefined} />);
    expect(waiting.container.querySelector("[data-title='video']")).toBeNull();
    cleanup();
    // A few seconds at the start is the default.
    const first = show();
    expect(first?.textContent).toBe("Profil Werkudara");
    expect(first?.getAttribute("data-mode")).toBe("awal");
    cleanup();
    expect(show("terus")?.getAttribute("data-mode")).toBe("terus");
    cleanup();
    expect(show("tidak")).toBeNull();
    cleanup();
    expect(show("terus", "  ")).toBeNull();
  });

  it("covers a YouTube video too until its player says it plays", () => {
    const { container } = render(<VideoSlide video="FWN1B1B7Gu8" title="Annual Meeting" loop={false} onEnd={() => undefined} />);
    expect(container.querySelector("iframe")?.getAttribute("src")).toContain("/embed/FWN1B1B7Gu8?autoplay=1&mute=1");
    expect(screen.getByRole("status").textContent).toBe("Menyiapkan video");
  });
});

describe("the birthday greeting", () => {
  const birthday = { name: "Contoh Satu Dua", call: "Pak Contoh", day: "20", month: "SEP", wish: "Wishing you a year ahead filled with meaningful moments, new opportunities, and continued growth. May it be a year of happiness, fulfillment, and many wonderful things to come.", photo: "", cut: false };

  it("writes the name, the date, the greeting, the wish and the foot", () => {
    const { container } = render(<BirthdaySlide birthday={birthday} />);
    expect(screen.getByRole("heading", { level: 1, name: "Contoh Satu Dua" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Happy Birthday Pak Contoh" })).toBeTruthy();
    expect(container.textContent).toContain("20SEP");
    expect(container.textContent).toContain("Wishing you a year ahead");
    // The card's own picture carries the mark, "Birthday", the frame, the flowers and the foot.
    expect([...container.querySelectorAll("img")].map(image => image.getAttribute("src"))).toEqual(["/wam/tv-bday-card.webp"]);
    keep("ultah", container);
  });

  it("never cuts a long name or a long wish: the name is broken into lines and set smaller, the wish is set smaller", () => {
    const name = "Raden Mas Kusumawardhani Prasetyaningrum Wibisono Hadiningrat Surakarta Yogyakarta Mangkunegaran";
    const wish = Array.from({ length: 12 }, (_, index) => `Semoga tahun ke-${index + 1} membawa kesehatan, rezeki, dan kebahagiaan yang tidak ada habisnya bagi seluruh keluarga.`).join(" ").slice(0, 600);
    const { container } = render(<BirthdaySlide birthday={{ ...birthday, name, wish }} />);
    const heading = screen.getByRole("heading", { level: 1, name });
    expect(heading.getAttribute("data-size")).not.toBe("besar");
    expect(heading.querySelectorAll("span").length).toBeGreaterThan(1);
    expect(container.textContent).toContain(wish);
    expect(Number((container.querySelector("h2")!.parentElement as HTMLElement).style.getPropertyValue("--wish"))).toBeLessThan(2.1);
    keep("ultah-panjang", container);
  });

  it("sets the usual name and wish as before: the name large, the wish at its largest", () => {
    const { container } = render(<BirthdaySlide birthday={birthday} />);
    expect(screen.getByRole("heading", { level: 1 }).getAttribute("data-size")).toBe("besar");
    expect((container.querySelector("h2")!.parentElement as HTMLElement).style.getPropertyValue("--wish")).toBe("2.1");
  });

  it("fits the card whole on any screen, upright and never stretched: on a screen standing up its width is the screen's", () => {
    const sheet = readFileSync("src/components/tv/tv.module.css", "utf8");
    const rule = sheet.split("}").find(one => /\.bdayCard \{/.test(one))!;
    expect(rule).toMatch(/width: min\(100vw, 100vh \* 1131 \/ 1600\)/);
    expect(rule).toMatch(/aspect-ratio: 1131 \/ 1600/);
    // A height of its own would stretch the picture when the screen is narrower than the card.
    expect(rule).not.toMatch(/(^|[; ])height:/);
  });

  it("has no rule in the stylesheet that cuts the name or the wish", () => {
    const sheet = readFileSync("src/components/tv/tv.module.css", "utf8");
    for (const rule of sheet.split("}").filter(one => /\.bday(Name|Wish|Line)/.test(one))) {
      expect(rule).not.toMatch(/line-clamp|text-overflow|overflow:\s*hidden/);
    }
  });

  it("shows the photo in the frame, and leaves the date out when there is none", () => {
    const { container } = render(<BirthdaySlide birthday={{ ...birthday, day: "", month: "", photo: "/foto.webp" }} />);
    expect([...container.querySelectorAll("img")].map(image => image.getAttribute("src"))).toEqual(["/wam/tv-bday-card.webp", "/foto.webp"]);
    expect(container.textContent).not.toContain("SEP");
  });

  it("stands a cut-out person in front of the frame, behind the card's flowers", () => {
    const { container } = render(<BirthdaySlide birthday={{ ...birthday, photo: "uji/orang.webp", cut: true }} />);
    // The card, the person, then the card's flowers over the person.
    expect([...container.querySelectorAll("img")].map(image => image.getAttribute("src"))).toEqual(["/wam/tv-bday-card.webp", "uji/orang.webp", "/wam/tv-bday-flowers.webp"]);
    keep("ultah-potong", container);
  });
});
