import { notFound } from "next/navigation";
import { UploadPortal } from "@/components/gallery/UploadPortal";

export const dynamic = "force-dynamic";

/** Layout check for the public upload page with sample data. ?masalah=1 shows an expired link. Uploading is refused (no real link). */
export default async function DevUploadPage({ searchParams }: { searchParams: Promise<{ masalah?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  return <UploadPortal token={"a".repeat(43)} eventTitle="Presentasi & Training Website WG bersama Vortex Buana Edumedia" label="Fotografer Budi" problem={params.masalah ? "Tautan ini sudah berakhir." : null} remaining={300} waits />;
}
