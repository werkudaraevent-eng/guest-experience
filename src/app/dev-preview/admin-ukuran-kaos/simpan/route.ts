import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

/** Stands in for the real save while previewing the admin page: answers like the real one and stores nothing. */
export async function PUT(request: Request) {
  if (process.env.NODE_ENV === "production") notFound();
  const window = await request.json();
  return Response.json({ ok: true, message: "Tersimpan (pratinjau, tidak disimpan).", data: { window } });
}
