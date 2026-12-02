import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { sampleRank } from "@/app/dev-preview/tv/sample-rank";
import base from "@/components/pra-wam/pra-wam.module.css";
import { sampleTvFeed } from "@/app/dev-preview/tv/sample";
import { RankSlide } from "./TvRank";
import { TvBoard } from "./TvBoard";
import css from "./tv.module.css";

afterEach(cleanup);

/** The slide on a board of its own, in the app's theme, as a TV plays it. */
const board = (rank: ReturnType<typeof sampleRank>, orientation: "mendatar" | "tegak" = "mendatar") =>
  render(<div data-wam-look="dream" data-wam-theme="dark" style={{ display: "contents" }}><div className={base.app}><main className={css.board} data-orientation={orientation}><RankSlide rank={rank} /></main></div></div>);

/** With TV_PLAYLIST_HTML set to a folder, the board is also written there as plain HTML with its stylesheets, to look at in a browser. */
function keep(name: string, container: HTMLElement) {
  const folder = process.env.TV_PLAYLIST_HTML;
  if (!folder) return;
  const sheets = ["src/components/pra-wam/pra-wam.module.css", "src/components/tv/tv.module.css", "src/components/tv/tv-rank.module.css"].map(file => readFileSync(file, "utf8")).join("\n");
  const html = container.innerHTML.replace(/_([A-Za-z][A-Za-z0-9]*)_[0-9a-f]{6}(?=[ "])/g, "$1");
  writeFileSync(`${folder}/${name}.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8"><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title><style>${sheets}\n.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}</style></head><body style="margin:0">${html}`
    + `<script>const b=document.querySelector("main");const o=()=>{b.style.setProperty("--u",Math.min(innerWidth,innerHeight)/100+"px");b.dataset.orientation=innerWidth>=innerHeight?"mendatar":"tegak"};o();addEventListener("resize",o)</script></body></html>`);
}

describe("the ranking slide", () => {
  it("stands the first three on a podium and lists everyone beside it", () => {
    const { container } = board(sampleRank(40));
    const podium = within(screen.getByRole("list", { name: "Tiga teratas" }));
    expect(podium.getAllByRole("listitem")).toHaveLength(3);
    expect(podium.getAllByRole("listitem").map(item => item.getAttribute("data-slot"))).toEqual(["tengah", "kiri", "kanan"]);
    expect(podium.getByText(/^Peringkat 1:/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Peringkat" })).toBeTruthy();
    // A crown over the first only.
    expect(container.querySelectorAll("[class*=podCrown]")).toHaveLength(1);
    expect(screen.getByRole("complementary", { name: "Semua peringkat" })).toBeTruthy();
    keep("peringkat", container);
  });

  it("keeps the head short: WLM, the race and the days left, and the title; no prize, no count", () => {
    const { container } = board(sampleRank(40));
    expect(screen.getByText("WLM")).toBeTruthy();
    expect(screen.getByText("Balapan Desember")).toBeTruthy();
    expect(screen.getByText("Sisa 29 hari")).toBeTruthy();
    expect(container.textContent).not.toContain("Hadiah");
    // How many people there are is said once, on the list's own title.
    expect(within(screen.getByRole("complementary", { name: "Semua peringkat" })).getByText("40 peserta")).toBeTruthy();
    expect(screen.getAllByText("40 peserta")).toHaveLength(1);
  });

  it("shows last month's champion, who defends the title, with their photo", () => {
    const { container } = board(sampleRank(40));
    const champion = within(screen.getByRole("complementary", { name: "Juara bertahan" }));
    expect(champion.getByText("Juara bertahan")).toBeTruthy();
    expect(champion.getByText("Wulan R.")).toBeTruthy();
    expect(champion.getByText("SM · Juara November")).toBeTruthy();
    expect(champion.getByText("7.480")).toBeTruthy();
    expect(container.querySelector("aside[aria-label='Juara bertahan'] img")?.getAttribute("src")).toContain("data:image/svg+xml");
  });

  it("stands the champion in the right column, over the list of everyone", () => {
    board(sampleRank(40));
    const champion = screen.getByRole("complementary", { name: "Juara bertahan" });
    const list = screen.getByRole("complementary", { name: "Semua peringkat" });
    expect(champion.parentElement).toBe(list.parentElement);
    expect(champion.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("leaves the champion out when nobody won last month", () => {
    board({ ...sampleRank(40), champion: null });
    expect(screen.queryByRole("complementary", { name: "Juara bertahan" })).toBeNull();
  });

  it("gives everyone their photo, and the initials to whoever has none or whose photo cannot load", () => {
    const rank = sampleRank(40);
    const { container } = board(rank);
    const firstList = container.querySelector("[class*=_rkList_]") as HTMLElement;
    const rows = [...firstList.querySelectorAll("li")];
    expect(rows).toHaveLength(40);
    // The fourth person of the sample has no photo: their initials stand in.
    const without = rank.rows.findIndex(row => !row.photo);
    expect(rows[without].querySelector("img")).toBeNull();
    expect(rows[without].textContent).toContain(rank.rows[without].name.split(" ").map(word => word[0]).join("").toUpperCase());
    expect(rows[0].querySelector("img")?.getAttribute("src")).toBe(rank.rows[0].photo);
    // The podium's own: the first's photo is in the middle, ringed.
    expect(container.querySelector("[data-slot=tengah] img")?.getAttribute("src")).toBe(rank.rows[0].photo);
    // A photo that cannot load is replaced by the initials.
    const broken = container.querySelector("[data-slot=kiri] img") as HTMLImageElement;
    fireEvent.error(broken);
    expect(container.querySelector("[data-slot=kiri] img")).toBeNull();
    expect(container.querySelector("[data-slot=kiri]")?.textContent).toContain("KM");
  });

  it("scrolls a long list by itself, slowly, drawn twice so its end meets its start, the copy hidden from readers", () => {
    const { container } = board(sampleRank(40));
    const view = container.querySelector("[class*=_view_]") as HTMLElement;
    expect(view.hasAttribute("data-scroll")).toBe(true);
    const lists = view.querySelectorAll("ol");
    expect(lists).toHaveLength(2);
    expect(lists[0].querySelectorAll("li")).toHaveLength(40);
    expect(lists[1].getAttribute("aria-hidden")).toBe("true");
    expect((view.firstElementChild as HTMLElement).style.animationDuration).toBe("104s");
  });

  it("keeps a short list still and once", () => {
    const { container } = board(sampleRank(7));
    const view = container.querySelector("[class*=_view_]") as HTMLElement;
    expect(view.hasAttribute("data-scroll")).toBe(false);
    expect(view.querySelectorAll("ol")).toHaveLength(1);
    expect((view.firstElementChild as HTMLElement).style.animationDuration).toBe("");
  });

  it("says so when nobody has points yet", () => {
    board(sampleRank(0));
    expect(screen.getByText("Belum ada yang mendapat poin bulan ini.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Tiga teratas" })).toBeNull();
  });

  it("writes the same board for a TV standing up", () => {
    const { container } = board(sampleRank(40), "tegak");
    expect(container.querySelector("main")?.getAttribute("data-orientation")).toBe("tegak");
    keep("peringkat-tegak", container);
  });
});

/** The window a board is drawn for. */
function size(width: number, height: number, touch = 0) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: touch });
}

describe("the ranking in the playlist", () => {
  const feed = () => ({ ...sampleTvFeed({ isi: "dua" }), playlist: [{ id: "p1", kind: "peringkat" as const, title: "", body: "", seconds: 30 }], rank: sampleRank(20) });

  it("is played by the board with the whole screen, the photo row of a TV in two rows stepping aside", () => {
    size(1920, 1080);
    const { container } = render(<TvBoard initial={feed()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Peringkat" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Tiga teratas" })).toBeTruthy();
    expect(container.querySelector("main")?.getAttribute("data-rows")).toBeNull();
    expect(container.querySelector("aside[aria-label='Foto kegiatan']")?.getAttribute("data-hidden")).toBe("true");
  });

  it("is a list with photos on a phone, with the champion above everyone", () => {
    size(375, 812, 5);
    Element.prototype.scrollTo = () => undefined;
    const { container } = render(<TvBoard initial={feed()} />);
    expect(screen.queryByRole("list", { name: "Tiga teratas" })).toBeNull();
    const everyone = screen.getByRole("list", { name: "Semua peringkat" });
    expect(everyone.querySelectorAll("li")).toHaveLength(20);
    expect(everyone.querySelector("li img")).toBeTruthy();
    expect(container.textContent).toContain("Juara bertahan");
    expect(container.textContent).toContain("Balapan Desember");
    keep("peringkat-hp", container);
  });
});

describe("the ranking with the longest words it may hold", () => {
  /** What a long board really has: a name of forty letters with no spaces, big points, a long race and department. */
  const long = () => {
    const rank = sampleRank(40);
    const words = ["Kusumawardhani Prasetyaningrum Wibisono", "Muhammad Abdurrahman Al-Fatihkusumawardhana", "Maria Magdalena Anastasia Dwiputri", "Siti Nurhaliza Binti Abdullah Rahman"];
    return {
      ...rank, race: "Balapan Desember Spesial Akhir Tahun", left: "Sisa 29 hari",
      champion: { name: "Raden Mas Hadiwidjojo Kusumodiningrat", department: "BAS", points: 1234567, photo: null, month: "November" },
      rows: rank.rows.map((row, index) => ({ ...row, name: index % 3 === 0 ? words[index % words.length] : row.name, points: index === 0 ? 987654 : row.points })),
    };
  };

  it("writes every name in full: nothing is cut with an ellipsis or a line limit", () => {
    const { container } = board(long());
    keep("peringkat-panjang", container);
    expect(container.textContent).toContain("Kusumawardhani Prasetyaningrum Wibisono");
    expect(container.textContent).toContain("Raden Mas Hadiwidjojo Kusumodiningrat");
    const sheet = readFileSync("src/components/tv/tv-rank.module.css", "utf8");
    expect(sheet).not.toMatch(/text-overflow:\s*ellipsis/);
    expect(sheet).not.toMatch(/line-clamp/);
    cleanup();
    keep("peringkat-panjang-tegak", board(long(), "tegak").container);
  });
});
