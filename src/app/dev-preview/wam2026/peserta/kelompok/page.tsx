import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { KelompokScreen } from "@/components/main-wam/peserta/kelompok/KelompokScreen";
import { TEAM_ROLES } from "@/lib/main-wam/peran-tim";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Kelompokku with a sample kelompok (dev-preview), the same shape the app passes: ?foto=ada (a team photo, 1 change left), ?foto=habis (both changes used). */
export default async function PreviewKelompok({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { foto } = await searchParams;
  const photo = foto === "ada" ? { url: "/wam/dresscode/tb1.webp", changes: 1, left: 1, ready: true } : foto === "habis" ? { url: "/wam/dresscode/tb1.webp", changes: 2, left: 0, ready: true } : { url: null, changes: 0, left: 2, ready: true };
  const sample = SAMPLE_GROUPS_V2[0];
  return <Frame path="/wam2026/saya/kelompok" now={previewTime({ waktu: "pemaparan" })}>
    <KelompokScreen group={{
      number: sample.number, name: sample.name,
      tagline: "Contoh tagline tim", specialization: "Contoh spesialisasi", motto: "Contoh motto tim",
      meId: sample.members[2]?.id,
      members: sample.members.map((m, index) => ({ id: m.id, name: m.name, department: m.department, role: TEAM_ROLES[index % TEAM_ROLES.length] })),
      photo,
    }} />
  </Frame>;
}
