/*
 * What a Timeline post is worth (owner, 31 Dec 2026: "kita harus mengetahui postingan yang berkualitas dan mana yang spam
 * dan ai, jadi jika terdeteksi ai kontennya tidak usah dikasih point"; migration 202612310020). People post as much as
 * they like; the AI scores each new post for spam and for being AI-made. From the first threshold the post stays up
 * without points; from the second it earns little until the panitia, who have the last word in Pemantau, call it fine: a
 * model cannot reliably tell an AI-made picture by its looks. No answer never costs points. A face in a good post earns
 * more (owner, the same day: "jika ada wajah bisa jadi acuan point tinggi juga"); the AI only says whether there is one,
 * never whose. How many points: poin.ts. Pure.
 */

export const QUALITY_MIGRATION = "202612310020_main_wam_kualitas_posting.sql";

export const POST_VERDICTS = ["berkualitas", "ragu", "spam", "ai"] as const;
export type PostVerdict = (typeof POST_VERDICTS)[number];
export const postVerdictLabels: Record<PostVerdict, string> = { berkualitas: "Berkualitas", ragu: "Ragu", spam: "Spam", ai: "Buatan AI" };

/** The verdicts under which a post earns nothing. */
export type HeldVerdict = "spam" | "ai";
export const isHeldVerdict = (verdict: PostVerdict | null): verdict is HeldVerdict => verdict === "spam" || verdict === "ai";

/** What the AI made of a post. `face`: someone's face is in the picture; null: it did not say. */
export type PostLook = { verdict: PostVerdict; face: boolean | null };

/** What the panitia can call a post themselves. */
export const POST_DECISIONS = ["wajar", "spam", "ai"] as const;
export type PostDecision = (typeof POST_DECISIONS)[number];

/** What is kept about a post: the AI's answer (null: it was not asked or did not answer) and the panitia's own word. */
export type PostCheck = {
  verdict: PostVerdict | null; spam: number | null; ai: number | null; reason: string; at: string | null;
  face?: boolean | null; /** The gratitude bonus that waits while the post is doubted. */ bonus?: number;
  decision?: { as: PostDecision; /** null: the super admin. */ by: string | null; at: string };
};

/** What the post counts as: the panitia's word, else the AI's; null: not judged. */
export function effectiveVerdict(check: PostCheck | undefined): PostVerdict | null {
  if (check?.decision) return check.decision.as === "wajar" ? "berkualitas" : check.decision.as;
  return check?.verdict ?? null;
}

export const REASON_MAX = 300;
export type PostScores = { spam: number; ai: number; face: boolean | null; reason: string };

/** The AI's answer, also when its reason is cut off; null when either score is missing. */
export function parsePostScores(text: string): PostScores | null {
  const score = (name: string) => {
    const found = text.match(new RegExp(`"${name}"\\s*:\\s*"?(\\d{1,3}(?:\\.\\d+)?)`))?.[1];
    return found === undefined ? null : Math.min(100, Math.round(Number(found)));
  };
  const spam = score("spam"), ai = score("ai");
  if (spam === null || ai === null) return null;
  const face = text.match(/"wajah"\s*:\s*"?(true|false|ya|tidak)\b/i)?.[1].toLowerCase();
  const reason = (text.match(/"alasan"\s*:\s*"((?:[^"\\]|\\.)*)/)?.[1] ?? "").replace(/\\n/g, " ").replace(/\\(["\\/])/g, "$1");
  return { spam, ai, face: face === undefined ? null : face === "true" || face === "ya", reason: reason.trim().slice(0, REASON_MAX) };
}

export function postVerdict({ spam, ai }: Pick<PostScores, "spam" | "ai">, holdFrom: number, doubtFrom: number): PostVerdict {
  const top = Math.max(spam, ai);
  if (top >= holdFrom) return ai > spam ? "ai" : "spam";
  return top >= doubtFrom ? "ragu" : "berkualitas";
}

export type PostFacts = { caption: string | null; cardText: string | null; gallery: boolean; /** The person's last posts, newest first; their pictures follow the post's own in this order. */ previous: { minutesAgo: number; caption: string | null }[] };

/** What the AI is told next to the picture. The person's words are quoted, so they cannot pass for ours. */
export function postPrompt({ caption, cardText, gallery, previous }: PostFacts): string {
  const said = (text: string | null) => (text?.trim() ? `caption ${JSON.stringify(text.trim())}` : "tanpa caption");
  return [
    `Gambar 1 adalah posting yang dinilai: ${said(caption)}.`,
    cardText?.trim() ? `Gambarnya kartu Teks buatan aplikasi, dengan tulisan peserta ${JSON.stringify(cardText.trim())}.` : gallery ? "Fotonya dipilih dari galeri HP." : "Fotonya diambil dengan kamera aplikasi.",
    previous.length ? "Posting sebelumnya dari orang yang sama:" : "Tidak ada posting lain dari orang ini dalam 24 jam terakhir.",
    ...previous.map((post, index) => `- Gambar ${index + 2}, ${post.minutesAgo} menit sebelumnya, ${said(post.caption)}.`),
  ].join("\n");
}
