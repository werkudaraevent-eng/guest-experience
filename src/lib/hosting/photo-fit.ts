/*
 * Fitting a photo to the TV cards (9 Dec 2026). Whatever is uploaded (any size, turned sideways by
 * the phone, a group or a single face) is brought to a size the TV can load fast, and the point
 * that matters in it is found, so a slot of any shape crops around that point and not blindly
 * around the middle. Pure where it can be: `focalPoint` reads pixels only, so it is tested.
 */

/** The long side a photo is kept at: enough for the biggest slot (1120 px wide on a 1920 px card) with room to spare. */
export const PHOTO_LONG_SIDE = 1800;
/** Photos narrower than this look soft on the biggest slot; the editor says so. */
export const PHOTO_SOFT_BELOW = 1100;

/**
 * The point of most interest in an image, as percent of its width and height. Edges (faces, clothes,
 * text) and skin tones weigh most; a gentle pull to the middle breaks ties, and the result stays
 * 12-88% so a crop never lands on the very edge. `data` is RGBA, as canvas gives it.
 */
export function focalPoint(data: Uint8ClampedArray, width: number, height: number): { x: number; y: number } {
  if (width < 3 || height < 3) return { x: 50, y: 50 };
  const grey = new Float32Array(width * height);
  for (let i = 0; i < grey.length; i += 1) grey[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  let sum = 0, sx = 0, sy = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x;
      const edge = Math.abs(grey[at + 1] - grey[at - 1]) + Math.abs(grey[at + width] - grey[at - width]);
      const r = data[at * 4], g = data[at * 4 + 1], b = data[at * 4 + 2];
      const skin = r > 95 && g > 40 && b > 20 && r > g && r > b && r - Math.min(g, b) > 15 && Math.abs(r - g) > 12 ? 40 : 0;
      const middle = 1 - 0.35 * (Math.abs(x / width - 0.5) + Math.abs(y / height - 0.5));
      const weight = (edge + skin) * middle;
      sum += weight; sx += weight * x; sy += weight * y;
    }
  }
  if (sum <= 0) return { x: 50, y: 50 };
  const clamp = (value: number) => Math.round(Math.min(88, Math.max(12, value)));
  return { x: clamp(sx / sum / width * 100), y: clamp(sy / sum / height * 100) };
}

export type FittedPhoto = { src: string; /** The same picture as a file, to send to the server. */ blob: Blob; x: number; y: number; width: number; height: number; soft: boolean };

/** Reads an image file in the browser: upright, at most PHOTO_LONG_SIDE, as a JPEG, with its focal point. */
export async function fitPhoto(file: Blob): Promise<FittedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, PHOTO_LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale), height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Foto tidak bisa diproses di perangkat ini.");
  context.drawImage(bitmap, 0, 0, width, height);
  const small = 96 / Math.max(width, height);
  const probe = document.createElement("canvas");
  probe.width = Math.max(3, Math.round(width * small)); probe.height = Math.max(3, Math.round(height * small));
  const probeContext = probe.getContext("2d", { willReadFrequently: true });
  if (!probeContext) throw new Error("Foto tidak bisa diproses di perangkat ini.");
  probeContext.drawImage(bitmap, 0, 0, probe.width, probe.height);
  const { x, y } = focalPoint(probeContext.getImageData(0, 0, probe.width, probe.height).data, probe.width, probe.height);
  bitmap.close();
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob(made => (made ? done(made) : fail(new Error("Foto tidak bisa diproses di perangkat ini."))), "image/jpeg", 0.86));
  return { src: canvas.toDataURL("image/jpeg", 0.86), blob, x, y, width, height, soft: width < PHOTO_SOFT_BELOW };
}
