import "server-only";
import { parsePostScores, postPrompt, postVerdict, type PostLook } from "@/lib/main-wam/kualitas";
import { askAssistant } from "../../ai/assistant";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwMissing } from "../errors";
import { loadAiPrompt } from "../misi/ai-verifier";
import { viewAddress } from "./storage";

/*
 * The AI's look at one new Timeline post (src/lib/main-wam/kualitas.ts), after the answer to the phone is sent. Anything
 * that goes wrong (switched off, no provider, no scores, the verdict not kept) means "not judged", the ordinary points: only
 * a verdict the panitia can see, and undo, in Pemantau costs someone points.
 */

const db = () => createPrivilegedClient();
const PREVIOUS_POSTS = 3;
const PREVIOUS_MS = 24 * 60 * 60_000;

export type JudgedPost = { id: string; caption: string | null; cardText?: string | null; gallery?: boolean };
type PhotoRow = { id: string; caption: string | null; created_at: string; file_key: string | null; thumb_key: string | null };

/** What the AI makes of this post; null: not judged. Never throws. */
export async function judgePost(ownerId: string, post: JudgedPost): Promise<PostLook | null> {
  try {
    const config = await loadAiPrompt("momen_kualitas");
    if (!config.enabled) return null;
    // Before its migration the verdict could not be shown to the panitia, so nothing is asked (or paid for).
    if ((await db().from("mw_post_checks").select("id").limit(1)).error) return null;
    const { data, error } = await db().from("mw_photos").select("id,caption,created_at,file_key,thumb_key").eq("owner_id", ownerId).eq("instan", false).order("created_at", { ascending: false }).limit(20);
    const rows = (error ? [] : data ?? []) as PhotoRow[];
    const own = rows.find(row => row.id === post.id);
    if (!own) return null;
    const at = Date.parse(own.created_at);
    const earlier = rows.filter(row => { const gap = at - Date.parse(row.created_at); return row.id !== own.id && gap >= 0 && gap <= PREVIOUS_MS; }).slice(0, PREVIOUS_POSTS);
    const picture = await viewAddress(own.file_key, "besar");
    if (!picture) return null;
    const shown = (await Promise.all(earlier.map(async row => ({ row, address: await viewAddress(row.thumb_key ?? row.file_key, "kecil") })))).flatMap(({ row, address }) => (address ? [{ row, address }] : []));
    const answer = await askAssistant({
      task: "momen_kualitas",
      instructions: config.systemPrompt,
      prompt: postPrompt({ caption: post.caption, cardText: post.cardText ?? null, gallery: post.gallery ?? false, previous: shown.map(({ row }) => ({ minutesAgo: Math.round((at - Date.parse(row.created_at)) / 60_000), caption: row.caption })) }),
      images: [picture, ...shown.map(({ address }) => address)].map(address => ({ data: new URL(address), mediaType: "image/jpeg" })),
      // The model's thinking counts toward this too.
      maxOutputTokens: 1_500,
      timeoutMs: 25_000,
    });
    if (!answer.ok) return null;
    const scores = parsePostScores(answer.text);
    if (!scores) { console.warn(`[momen] penilaian posting: jawaban AI tanpa skor (${answer.model}, ${answer.text.length} huruf)`); return null; }
    const verdict = postVerdict(scores, config.autoPassPct, config.reviewPct);
    const row = { id: post.id, verdict, spam_score: scores.spam, ai_score: scores.ai, reason: scores.reason, model: answer.model.slice(0, 200), checked_at: new Date().toISOString() };
    const keep = (values: typeof row & { has_face?: boolean | null }) => db().from("mw_post_checks").upsert(values, { onConflict: "id" });
    let { error: unsaved } = await keep({ ...row, has_face: scores.face });
    if (unsaved && mwMissing(unsaved)) ({ error: unsaved } = await keep(row)); // before migration 202612310030
    // 23503: the person deleted the photo meanwhile.
    if (unsaved) { if (unsaved.code !== "23503") console.warn("[momen] penilaian posting tidak tersimpan", unsaved.code); return null; }
    return { verdict, face: scores.face };
  } catch (problem) {
    console.warn("[momen] penilaian posting gagal", problem instanceof Error ? problem.name : "");
    return null;
  }
}
