/*
 * The id the portal gives a file: a hash of its name, size and last-modified time (the same file always has the same id).
 * It is what makes uploads safe to repeat and to resume after a reload: the server keeps a file once per id, and the browser
 * remembers which ids it has sent. Pure (Web Crypto when there is one, a plain hash when there is not).
 */

export type FileFacts = { name: string; size: number; lastModified: number };

const facts = (file: FileFacts) => `${file.name}\0${file.size}\0${file.lastModified}`;

/** 32 hex characters. */
export async function clientIdOf(file: FileFacts): Promise<string> {
  const text = facts(file);
  const subtle = typeof crypto !== "undefined" ? crypto.subtle : undefined;
  if (subtle) {
    const digest = new Uint8Array(await subtle.digest("SHA-256", new TextEncoder().encode(text)));
    return Array.from(digest.subarray(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
  }
  return fallbackId(text);
}

/** Four 32-bit FNV-1a lanes with different seeds: not secret, only stable and well spread. */
export function fallbackId(text: string): string {
  const lanes = [0x811c9dc5, 0x01000193, 0x9747b28c, 0x85ebca6b];
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    for (let lane = 0; lane < lanes.length; lane++) lanes[lane] = Math.imul(lanes[lane] ^ (code + lane), 0x01000193) >>> 0;
  }
  return lanes.map(lane => lane.toString(16).padStart(8, "0")).join("");
}
