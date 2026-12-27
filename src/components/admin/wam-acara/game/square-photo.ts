/** The puzzle board is square, so a colleague's photo is cut square before it is sent: the middle, and near the top where the face is. */
const SIDE = 1080;

export function faceCrop(width: number, height: number): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 5), side };
}

/** The photo as a square JPEG of at most 1080 px; the file as it is when this browser cannot read it (the server then says why). */
export async function squarePhoto(file: File): Promise<File> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { sx, sy, side } = faceCrop(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(SIDE, side);
    canvas.getContext("2d")!.drawImage(picture, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
    picture.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}
