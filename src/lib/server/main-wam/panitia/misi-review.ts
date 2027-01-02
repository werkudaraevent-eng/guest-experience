import "server-only";
import type { MisiReviewItem } from "@/lib/main-wam/misi/panitia-review";
import type { ReviewInput } from "@/lib/main-wam/misi/schema";
import { doubtNote } from "@/lib/main-wam/misi/verify";
import type { MainWamContext } from "../gate";
import { allMissions } from "../misi/read";
import { decideReview, listReviewQueue } from "../misi/review";
import { listGroupsReal } from "../read";

/*
 * The panitia's "Persetujuan Misi": Admin WAM's own review queue and decision (misi/review.ts), so a photo
 * decided on either side is decided for both. The callers have already passed the panitia gate.
 */

/** The mission photos waiting for a person, oldest first. */
export async function panitiaMisiReview(): Promise<MisiReviewItem[]> {
  const queue = await listReviewQueue();
  if (!queue.length) return [];
  const [missions, groups] = await Promise.all([allMissions(), listGroupsReal()]);
  const scopeOf = new Map(missions.data.map(mission => [mission.id, mission.scope]));
  const groupOf = new Map(groups.data.flatMap(group => group.members.map(member => [member.employeeId, group.name] as const)));
  return queue.map(item => ({
    id: item.id, scope: scopeOf.get(item.missionId) === "kelompok" ? "kelompok" : "mandiri", title: item.missionTitle, points: item.points,
    person: item.person, group: groupOf.get(item.personId) ?? "", submittedAt: item.submittedAt, hasPhoto: !!item.photo,
    tagged: item.tags.map(tag => tag.name), rules: item.rules.map(rule => rule.text),
    note: item.verifier?.provider === "manual" ? "" : doubtNote(item.verifier?.result),
  }));
}

/** Approve or reject one, in the panitia's name; answers the queue that is left. */
export async function decidePanitiaMisi(context: MainWamContext, id: string, input: ReviewInput): Promise<MisiReviewItem[]> {
  await decideReview(id, context.viewer.id, input);
  return panitiaMisiReview();
}
