import { parsePostScores, postPrompt, postVerdict, postVerdictLabels } from "@/lib/main-wam/kualitas";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { askAssistant } from "@/lib/server/ai/assistant";
import { checkOrigin, handle, success } from "@/lib/server/http";
import { parseVerdictJson } from "@/lib/server/main-wam/misi/ai-verifier";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const form = await request.formData();
    const taskKey = String(form.get("taskKey") ?? "misi_foto");
    const title = String(form.get("title") ?? "Uji foto");
    const systemPrompt = String(form.get("systemPrompt") ?? "");
    const autoPassPct = Number(form.get("autoPassPct") ?? 85) || 85;
    const reviewPct = Number(form.get("reviewPct") ?? 50) || 50;
    const photo = form.get("photo");
    if (!(photo instanceof File)) {
      return success({ putusan: "ragu", skor: 50, alasan: ["Pilih foto uji terlebih dahulu."] });
    }
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const post = taskKey === "momen_kualitas";
    const answer = await askAssistant({
      task: "uji_prompt",
      instructions: systemPrompt,
      prompt: post ? postPrompt({ caption: title, cardText: null, gallery: true, previous: [] }) : `Tugas: ${taskKey}\nInstruksi: ${title}`,
      images: [{ data: bytes, mediaType: photo.type || "image/jpeg" }],
      maxOutputTokens: post ? 1_500 : 300,
    });
    if (!answer.ok) {
      return success({ putusan: "ragu", skor: 50, alasan: ["Penyedia AI di Super Admin belum siap atau menolak permintaan."] });
    }
    if (post) {
      const scores = parsePostScores(answer.text);
      if (!scores) return success({ putusan: "Belum dinilai", skor: 0, alasan: ["Jawaban AI tidak berisi skor. Posting seperti ini mendapat poin biasa."] });
      return success({ putusan: postVerdictLabels[postVerdict(scores, autoPassPct, reviewPct)], skor: Math.max(scores.spam, scores.ai), alasan: [scores.reason, `Skor spam ${scores.spam}, skor buatan AI ${scores.ai}.`, scores.face === null ? "" : scores.face ? "Ada wajah orang." : "Tanpa wajah orang."].filter(Boolean) });
    }
    return success(parseVerdictJson(answer.text, autoPassPct, reviewPct));
  });
}
