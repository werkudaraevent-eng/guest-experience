import { notFound } from "next/navigation";
import { LayarAdmin } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";

export default function WamUiAdminPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <LayarAdmin />;
}
