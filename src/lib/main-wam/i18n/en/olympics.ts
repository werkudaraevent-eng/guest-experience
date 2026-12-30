import type { idOlympics } from "../id/olympics";

export const enOlympics: Record<keyof typeof idOlympics, string> = {
  "olympics.title": "Gelanggang Nusantara results",
  "olympics.open": "See Gelanggang Nusantara results",
  "olympics.table": "Medal table",
  "olympics.progress": "So far, {ready} of {all} sports finished",
  "olympics.done": "All sports finished. Overall winner: {team}",
  "olympics.rank": "Pos",
  "olympics.team": "Team",
  "olympics.gold": "Gold",
  "olympics.silver": "Silver",
  "olympics.bronze": "Bronze",
  "olympics.total": "Score",
  "olympics.count": "Gold counts {gold}, silver {silver}, bronze {bronze}. On an equal score, more gold comes first. This medal score is not the Klasemen points.",
  "olympics.sports": "Winners of each sport",
  "olympics.place": "Place {n}",
  "olympics.waiting": "No result yet",
  "olympics.stale": "The latest results could not load. Trying again automatically.",
};
