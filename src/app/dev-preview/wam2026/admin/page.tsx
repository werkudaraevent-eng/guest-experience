import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function DevAdminIndex() {
  if (process.env.NODE_ENV === "production") notFound();
  redirect("/dev-preview/wam2026/admin/ringkasan");
}
