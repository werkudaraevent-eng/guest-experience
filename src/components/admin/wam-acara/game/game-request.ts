import type { GameAdminData } from "@/lib/main-wam/admin/game-data";

/** One request of Game dan WLM: the whole page as the server answers it, or why it was not saved. */
export async function gameRequest(url: string, body: object | FormData, failed: string): Promise<{ data: GameAdminData } | { data: null; message: string }> {
  try {
    const form = body instanceof FormData;
    const response = await fetch(url, {
      method: form ? "POST" : "PUT", credentials: "same-origin",
      ...(form ? { body } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const answer = await response.json().catch(() => null) as { ok?: boolean; data?: GameAdminData; message?: string } | null;
    return response.ok && answer?.ok && answer.data ? { data: answer.data } : { data: null, message: answer?.message ?? `${failed} Coba lagi.` };
  } catch {
    return { data: null, message: `${failed} Periksa koneksi lalu coba lagi.` };
  }
}
