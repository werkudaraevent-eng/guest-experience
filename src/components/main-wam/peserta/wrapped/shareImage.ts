import { shareLines, shareTitle, type WrappedData } from "@/lib/main-wam/wrapped";
import { saveOriginal } from "@/components/main-wam/momen/saveFile";

/*
 * The Wrapped share card as a 1080 x 1920 PNG, drawn on a canvas in the browser (no library): the same layout as the
 * card on screen (prototype part 7). Colours are read from the --mw-media-kv-* tokens of the element given, fonts from
 * the app's own font tokens, pictures are the KV files in public/ (same origin, so the canvas can be saved).
 */

const W = 1080;
const H = 1920;
const S = W / 214; // the on-screen card is 214 px wide
const PARANG_PATHS = ["M-4 10c4-1 6-5 10-6s6 3 10 2 6-5 10-6", "M-4 24c4-1 6-5 10-6s6 3 10 2 6-5 10-6"];

export const SHARE_FILE_NAME = "wam-2026-wrapped.png";

function token(root: Element, name: string): string {
  return getComputedStyle(root).getPropertyValue(name).trim();
}

function picture(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`gambar ${src} tidak terbaca`));
    image.src = src;
  });
}

/** The parang band: the prototype's tile (28 px, two waves and two dots) repeated. */
function band(ctx: CanvasRenderingContext2D, y: number, height: number, colours: { ember: string; ember2: string; line: string }): void {
  const size = Math.round(10 * S);
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const t = tile.getContext("2d");
  if (t) {
    t.scale(size / 28, size / 28);
    t.strokeStyle = colours.ember;
    t.lineWidth = 2.2;
    t.lineCap = "round";
    for (const path of PARANG_PATHS) t.stroke(new Path2D(path));
    t.fillStyle = colours.ember2;
    for (const [x, cy] of [[6, 4.5], [20, 18.5]]) { t.beginPath(); t.arc(x, cy, 1.6, 0, Math.PI * 2); t.fill(); }
    const pattern = ctx.createPattern(tile, "repeat");
    if (pattern) { ctx.save(); ctx.translate(0, y); ctx.fillStyle = pattern; ctx.fillRect(0, 0, W, height); ctx.restore(); }
  }
  ctx.fillStyle = colours.line;
  ctx.fillRect(0, y, W, Math.max(2, Math.round(S / 2)));
}

/** Text that never gets cut: the size shrinks to fit the width, down to `min`, then it wraps. Returns the bottom. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number, min: number, family: string): number {
  let px = size;
  ctx.font = `700 ${px}px ${family}`;
  while (px > min && ctx.measureText(text).width > width) { px -= 2; ctx.font = `700 ${px}px ${family}`; }
  const words = text.split(" ");
  let line = "";
  let top = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { ctx.fillText(line, x, top); top += px * 1.15; line = word; } else line = next;
  }
  ctx.fillText(line, x, top);
  return top + px * 0.3;
}

/** The card as a PNG, or null where the browser cannot draw it (no canvas). */
export async function drawShareCard(root: Element, data: WrappedData, pictures: { wordmark: string; door: string }): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const c = {
    ink: token(root, "--mw-media-kv-ink"), ink2: token(root, "--mw-media-kv-ink-2"), ember: token(root, "--mw-media-kv-ember"), ember2: token(root, "--mw-media-kv-ember-2"),
    on2: token(root, "--mw-media-kv-on-2"), white: token(root, "--mw-media-kv-bright"), line: token(root, "--mw-media-kv-line"), lineStrong: token(root, "--mw-media-kv-line-strong"),
  };
  const display = token(root, "--mw-font-condensed") || "sans-serif";
  const sans = token(root, "--mw-font-sans") || "sans-serif";
  await document.fonts?.ready;
  const [wordmark, door] = await Promise.all([picture(pictures.wordmark), picture(pictures.door)]);

  const ground = ctx.createRadialGradient(W * 0.7, H * 0.18, 0, W * 0.7, H * 0.18, H * 0.75);
  ground.addColorStop(0, c.ink2);
  ground.addColorStop(0.58, c.ink);
  ground.addColorStop(1, c.ink);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);

  const bandH = Math.round(10 * S);
  band(ctx, 0, bandH, { ember: c.ember, ember2: c.ember2, line: c.lineStrong });
  band(ctx, H - bandH, bandH, { ember: c.ember, ember2: c.ember2, line: c.lineStrong });

  const pad = Math.round(14 * S);
  let y = bandH + Math.round(12 * S);
  const markW = Math.round(110 * S);
  const markH = markW * (wordmark.naturalHeight / wordmark.naturalWidth || 373 / 1200);
  ctx.drawImage(wordmark, pad, y, markW, markH);
  y += markH + Math.round(4 * S);
  const doorW = Math.round(200 * S);
  const doorH = doorW * (door.naturalHeight / door.naturalWidth || 716 / 1014);
  ctx.drawImage(door, 0, y, doorW, doorH);
  y += doorH + Math.round(2 * S);

  ctx.fillStyle = c.white;
  ctx.textBaseline = "top";
  fitText(ctx, shareTitle(data), pad, y, W - pad * 2, Math.round(17 * S), 48, display);

  // The lines sit at the bottom, above the band, each with its rule on top.
  const lines = shareLines(data);
  const rowH = Math.round(24 * S);
  let row = H - bandH - Math.round(12 * S) - lines.length * rowH;
  for (const line of lines) {
    ctx.fillStyle = c.line;
    ctx.fillRect(pad, row, W - pad * 2, 3);
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.on2;
    ctx.font = `400 ${Math.round(12 * S)}px ${sans}`;
    ctx.textAlign = "left";
    ctx.fillText(line.label, pad, row + rowH / 2);
    ctx.fillStyle = c.white;
    ctx.font = `700 ${Math.round(13 * S)}px ${sans}`;
    ctx.textAlign = "right";
    ctx.fillText(line.value, W - pad, row + rowH / 2);
    row += rowH;
  }
  ctx.textAlign = "left";

  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), "image/png"));
}

export type ShareOutcome = "disimpan" | "dibagikan" | "dibatalkan";

/** "Simpan gambar": the PNG to the phone (the share sheet on an iPhone, a download elsewhere). */
export async function saveShareCard(blob: Blob): Promise<ShareOutcome> {
  const outcome = await saveOriginal(new File([blob], SHARE_FILE_NAME, { type: "image/png" }));
  return outcome === "diunduh" ? "disimpan" : outcome;
}

/** Whether "Bagikan" can open the phone's share sheet at all. */
export const canShareNatively = (): boolean => typeof navigator !== "undefined" && typeof navigator.share === "function";

/** "Bagikan": the share sheet with the PNG when the browser takes files, else with the words alone. */
export async function shareShareCard(blob: Blob | null, text: string): Promise<ShareOutcome> {
  const file = blob ? new File([blob], SHARE_FILE_NAME, { type: "image/png" }) : null;
  const withFile = file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  try {
    await navigator.share(withFile ? { files: [file], title: "WAM 2026 Wrapped", text } : { title: "WAM 2026 Wrapped", text });
    return "dibagikan";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "dibatalkan";
    throw error;
  }
}
