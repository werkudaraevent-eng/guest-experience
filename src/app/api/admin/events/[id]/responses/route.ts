import { z } from "zod";
import { addAdminRsvp, listRsvps } from "@/lib/server/responses";
import { adminRsvpSchema } from "@/lib/validation";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { requireApiAdmin, requireEventAccess } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";
const idSchema = z.uuid();

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    const id = validate(idSchema, (await params).id);
    await requireEventAccess(id);
    const url = new URL(request.url);
    const attendance = url.searchParams.get("attendance");
    const result = await listRsvps(id, {
      page: Number(url.searchParams.get("page")) || 1,
      attendance: attendance === "yes" || attendance === "no" ? attendance : undefined,
      q: (url.searchParams.get("q") ?? "").trim().slice(0, 100) || undefined,
    });
    return success(result, "Daftar konfirmasi dimuat.");
  });
}

/** POST: "Tambah jawaban", an answer the committee records for a guest (counts in the BEO). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const id = validate(idSchema, (await params).id);
    await requireEventAccess(id);
    const input = validate(adminRsvpSchema, await readJson(request, 10_000));
    return success(await addAdminRsvp(id, input), `Jawaban ${input.name} disimpan.`);
  });
}
