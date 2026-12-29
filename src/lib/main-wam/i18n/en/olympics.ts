import type { idOlympics } from "../id/olympics";

export const enOlympics: Record<keyof typeof idOlympics, string> = {
  "olympics.title": "WAM Olympics results",
  "olympics.open": "See WAM Olympics results",
  "olympics.intro": "Winners appear here once the committee records each sport.",
  "olympics.place": "Place {n}",
  "olympics.waiting": "No result yet",
  "olympics.stale": "The latest results could not load. Trying again automatically.",
};
