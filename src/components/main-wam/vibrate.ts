/** A short buzz (Android; iPhone's web has none). Only after the person touched the page. */
export function vibrate(pattern: number | number[]) {
  try {
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (navigator.vibrate && (!activation || activation.hasBeenActive)) navigator.vibrate(pattern);
  } catch { /* not supported */ }
}
