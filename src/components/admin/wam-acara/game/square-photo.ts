/** The puzzle board is square, so a colleague's photo is cut square before it is sent: the middle, and near the top where the face is. */
const SIDE = 1080;

export function faceCrop(width: number, height: number): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 5), side };
}

type Cut = { sx: number; sy: number; width: number; height: number; /** Written this much smaller; 1 or less. */ scale: number };

async function redraw(file: File, cutOf: (width: number, height: number) => Cut): Promise<File> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { sx, sy, width, height, scale } = cutOf(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const pen = canvas.getContext("2d")!;
    // A JPEG has no transparency: without this, a see-through PNG (a floor plan) turns black.
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, sx, sy, width, height, 0, 0, canvas.width, canvas.height);
    picture.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

/** The photo as a square JPEG of at most 1080 px; the file as it is when this browser cannot read it (the server then says why). */
export const squarePhoto = (file: File): Promise<File> => redraw(file, (width, height) => {
  const { sx, sy, side } = faceCrop(width, height);
  return { sx, sy, width: side, height: side, scale: Math.min(1, SIDE / side) };
});

/** The whole photo as a JPEG of at most `side` px: a phone photo is larger than one request may be. */
export const shrinkPhoto = (file: File, side = 1600): Promise<File> => redraw(file, (width, height) => ({ sx: 0, sy: 0, width, height, scale: Math.min(1, side / Math.max(width, height)) }));
