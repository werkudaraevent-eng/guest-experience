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
    const answer = await askAssistant({
      instructions: systemPrompt,
      prompt: `Tugas: ${taskKey}\nInstruksi: ${title}`,
      images: [{ data: bytes, mediaType: photo.type || "image/jpeg" }],
      maxOutputTokens: 300,
    });
    if (!answer.ok) {
      return success({ putusan: "ragu", skor: 50, alasan: ["Penyedia AI di Super Admin belum siap atau menolak permintaan."] });
    }
    return success(parseVerdictJson(answer.text, autoPassPct, reviewPct));
  });
}
