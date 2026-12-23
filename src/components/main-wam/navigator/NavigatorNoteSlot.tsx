import "server-only";
import { z } from "zod";
import { isNavigator } from "@/lib/main-wam/navigator";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { readNavigatorNote } from "@/lib/server/main-wam/navigator/notes";
import { NavigatorNoteCard } from "./NavigatorNoteCard";

/**
 * Catatanku on Detail sesi, on the server: only for a Navigator WAM (anyone else gets nothing, and nothing is
 * read), and only on a real session (a sample rundown's made-up id has no note). Filled by both ways into
 * Detail sesi (the page and the intercepted sheet) through SessionSheetServer's `note`.
 */
export async function NavigatorNoteSlot({ sessionId, viewer }: { sessionId: string; viewer: Pick<MainWamViewer, "id" | "position"> }) {
  if (!isNavigator(viewer) || !z.uuid().safeParse(sessionId).success) return null;
  return <NavigatorNoteCard key={sessionId} sessionId={sessionId} initial={await readNavigatorNote(viewer.id, sessionId)} />;
}
