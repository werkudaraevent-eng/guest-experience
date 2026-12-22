import { operasiInputSchema } from "@/lib/main-wam/admin/operasi";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { loadOperasi, saveOperasi } from "@/lib/server/main-wam/admin/operasi";

export const dynamic = "force-dynamic";

const SAVED: Record<string, string> = {
  photo: "Keputusan foto tersimpan.",
  comment: "Komentar tersimpan.",
  acara: "Pengaturan acara tersimpan.",
  task_add: "Tugas ditambahkan.",
  task_done: "Tugas diperbarui.",
  task_delete: "Tugas dihapus.",
};

export function GET() {
  return handle(async () => {
    await requireApiAdmin();
    return success(await loadOperasi());
  });
}

export function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(operasiInputSchema, await readJson(request, 16_000));
    await saveOperasi(input);
    return success(await loadOperasi(), SAVED[input.section]);
  });
}
