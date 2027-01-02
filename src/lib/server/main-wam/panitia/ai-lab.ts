import "server-only";
import { isLabSession, type LabControl } from "@/lib/main-wam/ai-lab";
import { labBoard } from "../ai-lab";
import { spillNow } from "../spill";
import { voteBoard } from "../vote";

/** What the AI Lab control shows: the files and hours, whether participants see AI Lab yet, and the jury's vote. Without the vote the rest still shows. */
export async function labControl(now: Date): Promise<LabControl> {
  const [board, spill, votes] = await Promise.all([labBoard(now), spillNow(), voteBoard(now).catch(() => null)]);
  const vote = votes?.sessions.find(session => session.settings.coe && isLabSession(session.title));
  return { now: now.toISOString(), board, hidden: !!spill, vote: vote ? { id: vote.id, title: vote.title, status: vote.status, voters: vote.voters } : null };
}
