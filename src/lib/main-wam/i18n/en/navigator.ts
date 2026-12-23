/* Navigator WAM (23 Dec 2026): the interns' own view. Same keys as id/navigator.ts. */
import type { idNavigator } from "../id/navigator";

export const enNavigator: Record<keyof typeof idNavigator, string> = {
  "navigator.label": "WAM Navigator",
  "navigator.screen.snacks": "Participants' snacks",
  "navigator.screen.carbon": "Help fill carbon footprints",
  // Beranda and Saya (A).
  "navigator.home.snacksSub": "Recap and each participant's favourites",
  "navigator.home.carbonSub": "For participants who have not filled it",
  "navigator.home.photoNote": "Photos you post show in Momen for everyone, without points.",
  "navigator.photo.hint": "Navigator photos earn no points. Your photo still shows in the Timeline and Gallery.",
};
