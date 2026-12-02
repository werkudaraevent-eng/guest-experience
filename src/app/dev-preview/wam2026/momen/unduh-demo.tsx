"use client";

import { useEffect, useMemo } from "react";
import { Gallery } from "@/components/main-wam/momen/Gallery";
import type { DownloadDemo } from "@/components/main-wam/unduh/types";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";
import { DownloadFailure } from "@/lib/main-wam/unduh/run";

/*
 * Galeri's select mode and download sheet in the previews (keputusan 46), with nothing real behind them: a fake fetch that makes small JPEGs
 * on a canvas (no server, no storage), a download that only records what would be saved (window.__demoDownloads), and a list of steps that
 * presses the buttons a person would, so one address shows one state. `?simpan=nyata` saves the files for real (to check a ZIP's insides),
 * `?lambat=1` makes each photo take a second, `?gagal=1` makes one part fail until it is tried again.
 */

import type { DemoLook } from "./unduh-states";

type DemoWindow = Window & { __demoDownloads?: { name: string; size: number }[]; __demoFetched?: number };

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("aborted", "AbortError")); }, { once: true });
});

/** A few real JPEGs, drawn once and reused: different colours, a frame number on them. */
const pictures: Promise<Uint8Array>[] = [];
function picture(index: number): Promise<Uint8Array> {
  const at = index % 8;
  pictures[at] ??= new Promise<Uint8Array>((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = 640; canvas.height = 427;
    const context = canvas.getContext("2d");
    if (!context) { reject(new Error("no canvas")); return; }
    const gradient = context.createLinearGradient(0, 0, 640, 427);
    gradient.addColorStop(0, `hsl(${at * 43}, 60%, 55%)`);
    gradient.addColorStop(1, `hsl(${at * 43 + 60}, 55%, 28%)`);
    context.fillStyle = gradient; context.fillRect(0, 0, 640, 427);
    context.fillStyle = "rgba(255,255,255,.85)"; context.font = "bold 64px sans-serif"; context.fillText(`WAM ${at + 1}`, 40, 230);
    canvas.toBlob(blob => { if (!blob) { reject(new Error("no jpeg")); return; } void blob.arrayBuffer().then(buffer => resolve(new Uint8Array(buffer))); }, "image/jpeg", 0.8);
  });
  return pictures[at];
}

/** `n` photos taken from 08.00 WIB on 6 January 2027, about 40 seconds apart (some within the same second, to show the numbering). */
function makeItems(n: number, kind: "momen" | "fotografer"): DownloadItem[] {
  return Array.from({ length: n }, (_, index) => {
    const at = Date.UTC(2027, 0, 6, 1, 0, 0) + index * 40_000 + (index % 9 === 4 ? -1000 : 0);
    return { id: `00000000-0000-4000-8d00-${String(index).padStart(12, "0")}`, takenAt: new Date(at).toISOString(), url: `demo:${index}`, bytes: kind === "fotografer" ? 1_300_000 + (index % 7) * 150_000 : null, kind };
  });
}

/** The words the steps press, in English too (?lang=en), so one list of steps serves both languages. */
const ENGLISH: Record<string, string> = {
  "Pilih": "Select", "Batal": "Cancel", "Menu pilihan": "Selection menu", "Tentang unduhan": "About downloads", "Unduh semua": "Download all", "Batalkan": "Stop download",
  "Unduh semua foto di Pemaparan departemen": "Download all photos in Pemaparan departemen",
};

function click(text: string) {
  const targets = Array.from(document.querySelectorAll<HTMLElement>("button, a, [role=button], [role=radio]"));
  const nameOf = (element: HTMLElement) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
  const wanted = [text, ENGLISH[text]].filter(Boolean);
  const found = targets.find(element => wanted.includes(nameOf(element))) ?? targets.find(element => wanted.some(name => nameOf(element).startsWith(name)));
  found?.click();
}
function tile(index: number) {
  const grid = Array.from(document.querySelectorAll<HTMLElement>("ul[aria-label]")).find(list => list.querySelector("button[aria-pressed]"));
  grid?.querySelectorAll<HTMLElement>("button")[index]?.click();
}

export function DemoGallery({ gallery, look = {} }: { gallery: Omit<Parameters<typeof Gallery>[0], "download">; look?: DemoLook }) {
  const download = useMemo<DownloadDemo>(() => {
    const speed = look.speed ?? 90;
    const budget = { fails: look.fail ? 9 : 0 };
    const w = (typeof window === "undefined" ? {} : window) as DemoWindow;
    w.__demoDownloads = []; w.__demoFetched = 0;
    return {
      mode: look.mode, delay: look.delay,
      all: (scope) => (look.total ? makeItems(look.total, scope === "album" ? "fotografer" : "momen") : null),
      deps: {
        fetchBytes: async (item, signal) => {
          await sleep(speed, signal);
          const index = Number(item.url.split(":")[1] ?? item.id.slice(-4)) || 0;
          // The second part's first photos: three tries each fail, then it works (what a retry shows).
          if (budget.fails > 0 && index >= 40 && index < 43) { budget.fails -= 1; throw new DownloadFailure("server", "503"); }
          w.__demoFetched = (w.__demoFetched ?? 0) + 1;
          return picture(Number.isFinite(index) ? index : 0);
        },
        ...(look.real ? {} : {
          download: (blob: Blob, name: string) => { w.__demoDownloads?.push({ name, size: blob.size }); },
          share: async (file: File) => { w.__demoDownloads?.push({ name: file.name, size: file.size }); return "dibagikan" as const; },
        }),
        pause: ms => sleep(Math.min(ms, 300)),
      },
    };
  }, [look.speed, look.fail, look.mode, look.total, look.real, look.delay]);

  const steps = look.steps;
  useEffect(() => {
    if (!steps?.length) return;
    let live = true;
    void (async () => {
      for (const step of steps) {
        await sleep("wait" in step ? step.wait : 450);
        if (!live) return;
        if ("click" in step) click(step.click);
        else if ("tile" in step) tile(step.tile);
      }
    })();
    return () => { live = false; };
  }, [steps]);

  return <Gallery {...gallery} download={download} />;
}
