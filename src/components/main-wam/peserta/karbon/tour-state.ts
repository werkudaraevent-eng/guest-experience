/*
 * Whether the Jejak karbon tour was asked for (KONTRAK 44): the guide's "Tunjukkan di layar" asks, the screen takes the request
 * once on its next open. It never starts by itself (owner, 26 Dec 2026: the guide stays apart from the screen). Kept in memory:
 * the guide and the screen are pages of one app, with no full reload between them.
 */
let asked = false;

export function requestTour() { asked = true; }

/** True once after a request. */
export function takeTourRequest(): boolean {
  const was = asked;
  asked = false;
  return was;
}
