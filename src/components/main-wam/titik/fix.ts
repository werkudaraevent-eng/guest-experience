"use client";

/*
 * One position for Titik kumpul. The first answer of a phone is often coarse (a cell tower), so this listens until one is
 * good enough and otherwise hands over the best there was when the time is up.
 */

export type GatherFix = { latitude: number; longitude: number; accuracy: number };
export type FixFailure = "ditolak" | "gagal";

export function bestFix({ goodM = 50, waitMs = 10_000, keptMs = 15_000 }: { goodM?: number; waitMs?: number; /** How old a position the phone still holds may be; 0 for who just pressed the button after walking on. */ keptMs?: number } = {}): Promise<GatherFix> {
  return new Promise((resolve, reject: (reason: FixFailure) => void) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { reject("gagal"); return; }
    const phone = navigator.geolocation;
    let best: GatherFix | null = null;
    let over = false;
    let watch: number | null = null;
    let timer = 0;
    const finish = (failure: FixFailure = "gagal") => {
      if (over) return;
      over = true;
      window.clearTimeout(timer);
      if (watch !== null) phone.clearWatch(watch);
      if (best) resolve(best); else reject(failure);
    };
    watch = phone.watchPosition(({ coords }) => {
      // The wait starts with the first reading: before it the person may still be answering the system's question.
      if (!best) timer = window.setTimeout(finish, waitMs);
      if (!best || coords.accuracy < best.accuracy) best = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy };
      if (best.accuracy <= goodM) finish();
    }, error => finish(error.code === error.PERMISSION_DENIED ? "ditolak" : "gagal"), { enableHighAccuracy: true, timeout: 20_000, maximumAge: keptMs });
    if (over) phone.clearWatch(watch);
  });
}
