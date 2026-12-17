import { requireApiAdmin } from "@/lib/server/admin-session";
import { handle } from "@/lib/server/http";
import { sameOriginRead } from "@/lib/server/pra-wam/hr-lock";
import { shirtWorkbook } from "@/lib/server/pra-wam/shirt-size";

export const dynamic = "force-dynamic";

/** GET (any admin): the shirt sizes as .xlsx, the count per size for the order and every person's choice. */
export async function GET(request: Request) {
  return handle(async () => {
    await requireApiAdmin();
    sameOriginRead(request);
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    return new Response(new Uint8Array(await shirtWorkbook()), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="ukuran-kaos-${day}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
