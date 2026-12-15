import { z } from "zod";
import { requireApiAdmin } from "@/lib/server/admin-session";
import { checkOrigin, handle, readJson, success, validate } from "@/lib/server/http";
import { autoSeat, clearSeats, saveSeat } from "@/lib/server/pra-wam/invitation-seats";

export const dynamic = "force-dynamic";

const seatSchema = z.object({
  sessionId: z.uuid("Sesi tidak dikenali."),
  seatNo: z.number().int("Kursi harus bilangan bulat.").min(0, "Kursi itu tidak ada.").max(31, "Kursi itu tidak ada."),
  employeeId: z.uuid("Orang tidak dikenali.").nullable(),
  role: z.enum(["tuan_rumah", "hod", "sekretaris", "peserta"], "Pilih peran: Peserta, HOD, Sekretaris, atau Tuan rumah."),
}).strict();
const actionSchema = z.object({ sessionId: z.uuid("Sesi tidak dikenali."), action: z.enum(["auto", "clear"], "Pilih bagi otomatis atau kosongkan.") }).strict();

/** PUT: seats one chair of a session (employeeId null empties it); the person's old chair is freed (any admin). */
export async function PUT(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(seatSchema, await readJson(request, 2_000));
    return success(await saveSeat(input.sessionId, input.seatNo, input.employeeId, input.role), input.employeeId ? "Kursi disimpan." : "Kursi dikosongkan.");
  });
}

/** POST: "auto" seats whoever has no chair (hosts first, then by name, chairs already set stay); "clear" empties the plan. */
export async function POST(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    checkOrigin(request);
    const input = validate(actionSchema, await readJson(request, 2_000));
    return input.action === "auto"
      ? success(await autoSeat(input.sessionId), "Kursi dibagi otomatis.")
      : success(await clearSeats(input.sessionId), "Semua kursi dikosongkan.");
  });
}
