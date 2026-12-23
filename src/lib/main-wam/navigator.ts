/*
 * Navigator WAM (owner, 23 Dec 2026): the interns' own view of the WAM app. They help run the event on the
 * ground, so they see the agenda (with a private note per session), Momen (photos earn no points), their own
 * Jejak karbon plus a way to fill it for participants who could not, and the participants' favourite snacks.
 * No game, kelompok, misi, klasemen or points. The name is "Navigator WAM", never "Kru" or "Intern" on screen.
 * Who: an active employee whose position is "Intern" or starts with "Intern " (same rule as the admin list).
 */
import type { MainWamViewer } from "./types";

export const NAVIGATOR_LABEL = "Navigator WAM";

/** True for the interns' positions: "Intern", "Intern Finance", not "Internal Audit". */
export function isNavigatorPosition(position: string | null | undefined): boolean {
  const p = (position ?? "").trim().toLowerCase();
  return p === "intern" || p.startsWith("intern ");
}

/** The signed-in person is a Navigator (their position, not a role on the account). */
export function isNavigator(viewer: Pick<MainWamViewer, "position">): boolean {
  return isNavigatorPosition(viewer.position);
}
