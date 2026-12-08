import { notFound } from "next/navigation";
import { UploadPortal } from "@/components/gallery/UploadPortal";

export const dynamic = "force-dynamic";

const FILES = [
  { name: "IMG_4821.jpg", state: "done" as const }, { name: "IMG_4822.jpg", state: "done" as const }, { name: "IMG_4823.heic", state: "done" as const },
  { name: "IMG_4824.jpg", state: "busy" as const }, { name: "IMG_4825.jpg", state: "busy" as const }, { name: "IMG_4826.jpg", state: "wait" as const },
];

/**
 * Layout check for the public upload page, with sample data. ?v= picks what to see:
 * tv (a link that sends to the TV, mid-upload), acara (a link for one event, nothing picked yet), selesai (all sent),
 * gagal (some failed), masalah (an expired link). Uploading is refused here (no real link).
 */
export default async function DevUploadPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { v = "tv" } = await searchParams;
  const token = "a".repeat(43);
  if (v === "acara") return <UploadPortal token={token} eventTitle="Gala Dinner Akhir Tahun PT Sinar Abadi" label="Panitia lapangan" problem={null} remaining={150} waits />;
  if (v === "selesai") return <UploadPortal token={token} eventTitle="Presentasi & Training Website WG bersama Vortex Buana Edumedia" label="Fotografer Budi" problem={null} remaining={300} waits={false} toTv sample={FILES.slice(0, 4).map(file => ({ ...file, state: "done" as const }))} />;
  if (v === "gagal") return <UploadPortal token={token} eventTitle="Gala Dinner Akhir Tahun PT Sinar Abadi" label="Panitia lapangan" problem={null} remaining={150} waits sample={[{ name: "IMG_5001.jpg", state: "done" }, { name: "IMG_5002.heic", state: "fail", error: "Foto HEIC tidak bisa dibuka di browser ini. Unggah dari Safari, atau ubah ke JPEG dulu." }, { name: "IMG_5003.jpg", state: "fail", error: "Unggahan ke penyimpanan gagal. Periksa jaringan lalu coba lagi." }]} />;
  if (v === "masalah") return <UploadPortal token={token} eventTitle="Gala Dinner Akhir Tahun PT Sinar Abadi" label="Panitia lapangan" problem="Tautan ini sudah berakhir." remaining={null} waits />;
  return <UploadPortal token={token} eventTitle="Presentasi & Training Website WG bersama Vortex Buana Edumedia" label="Fotografer Budi" problem={null} remaining={300} waits={false} toTv sample={FILES} />;
}
