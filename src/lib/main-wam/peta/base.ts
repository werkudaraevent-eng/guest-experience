import type { LatLng } from "./geo";

/*
 * The base map (KONTRAK 47): roads, parks, water and buildings of the 3 km circle, drawn by the app itself as SVG from static
 * OpenStreetMap data (public/wam/peta/dasar-osm.json, 85 KB, 34 KB gzipped), so there is no tile server and no API key. The file is
 * loaded only when the map screen opens. It is rebuilt with scripts of the owner's events folder (docs/main-wam/PETA.md).
 * The data is OpenStreetMap's: the map always shows "© kontributor OpenStreetMap" with a link (the ODbL licence asks for it).
 */

/** Where the static file is served from (public/ is the site's root). */
export const PETA_BASE_URL = "/wam/peta/dasar-osm.json";
/** The licence page the attribution links to. */
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

/** What was true when the file was built (checked against the file by a test): the centre its roads are cut around, and the day. */
export const PETA_BASE_INFO = { source: "OpenStreetMap", taken: "2026-12-15", center: { lat: -7.885671, lng: 112.5213524 } satisfies LatLng } as const;

/** One road name on the base map: text, x, y (metres from the base's own centre), angle (degrees) and its rank (1 main road, 2 and 3 smaller). */
export type BaseRoadName = [name: string, x: number, y: number, angle: number, rank: number];

/** The file's shape. `d` holds SVG path data in metres from the base's own centre (x east, y south). */
export type PetaBase = {
  ver: number;
  sumber: string;
  diambil: string;
  pusat: { lat: number; lng: number; nama?: string };
  r: number;
  d: { j1: string; j2: string; j3: string; sg: string; air: string; taman: string; bgn: string };
  nama: BaseRoadName[];
};

/** A loaded file is trusted only when it has this shape: anything else is "peta belum dapat dimuat". */
export function isPetaBase(value: unknown): value is PetaBase {
  if (!value || typeof value !== "object") return false;
  const raw = value as Record<string, unknown>;
  const d = raw.d as Record<string, unknown> | undefined;
  const center = raw.pusat as Record<string, unknown> | undefined;
  return raw.ver === 1 && typeof raw.r === "number" && !!d && ["j1", "j2", "j3", "sg", "air", "taman", "bgn"].every(key => typeof d[key] === "string")
    && !!center && Number.isFinite(center.lat) && Number.isFinite(center.lng) && Array.isArray(raw.nama);
}

/** The road names to draw on first sight: at most four main roads (rank 1). */
export const mainRoadNames = (base: PetaBase, limit = 4): BaseRoadName[] => base.nama.filter(name => name[4] === 1).slice(0, limit);
