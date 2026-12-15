import { formatDistance, haversineM, outsideMessage, RADIUS_M, validCoordinate, type LatLng } from "./geo";
import { linkWords, parseMapsLink } from "./link";

/*
 * What Admin shows under the "Tempel tautan Google Maps" box (KONTRAK 47): the link is read only for its COORDINATES, then the
 * point is held against the 3 km of the map. A point beyond it is refused with the exact words "Titik ini {x} km dari hotel,
 * di luar batas peta". Pure: the page draws the message, the server asks the same question again before it saves.
 */

export type PointCheck =
  | { status: "kosong" | "pendek" | "tidak"; message: string }
  | { status: "luar"; lat: number; lng: number; meters: number; message: string }
  | { status: "ok"; lat: number; lng: number; meters: number; message: string };

export function checkPoint(link: string, center: LatLng): PointCheck {
  const read = parseMapsLink(link);
  if (read.status === "kosong" || read.status === "pendek" || read.status === "tidak") return { status: read.status, message: linkWords[read.status] };
  const point = { lat: read.lat, lng: read.lng };
  if (!validCoordinate(point)) return { status: "tidak", message: linkWords.tidak };
  const meters = haversineM(center, point);
  if (meters > RADIUS_M) return { status: "luar", ...point, meters, message: outsideMessage(meters) };
  return { status: "ok", ...point, meters, message: `Koordinat terbaca: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}. ${formatDistance("id", meters)} dari hotel, di dalam batas peta.` };
}
