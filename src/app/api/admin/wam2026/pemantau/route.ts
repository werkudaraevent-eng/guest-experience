import { decisionSchema } from "@/lib/main-wam/admin/pemantau";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { decidePemantau, loadPemantau } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";

/** GET: everyone's points and everything they sent (Admin WAM 2026, Pemantau). */
export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadPemantau());
  });
}

/** POST {key, action: "sembunyikan" | "tampilkan" | "hapus", from, reason?, note?}: one post or comment. */
export function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(decisionSchema, await readJson(request, 4_000));
    await decidePemantau(input);
    return success(null, input.action === "sembunyikan" ? "Konten disembunyikan." : input.action === "hapus" ? "Konten dihapus." : "Konten tampil lagi.");
  });
}
