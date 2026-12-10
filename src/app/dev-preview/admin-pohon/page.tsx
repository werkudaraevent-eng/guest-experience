import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PraWamTree } from "@/components/admin/wam/PraWamTree";
import { DEFAULT_GUIDE, DEFAULT_RULES } from "@/lib/pra-wam/tree-lighting";
import admin from "@/components/admin/admin.module.css";

export const dynamic = "force-dynamic";

/* Layout check for Admin Pra WAM → Christmas Tree Lighting with made-up data, without signing in (?acak=1 after a draw, ?demo=1 during a demo of 3 people). Buttons call the real API, which refuses without a session. */
export default async function DevTreeAdminPage({ searchParams }: { searchParams: Promise<{ acak?: string; demo?: string; lebih?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const trial = !!query.demo, drawn = !!query.acak || trial;
  const spots = [
    { id: "lobi", name: "Lobi depan", capacity: 8 }, { id: "teras", name: "Teras depan", capacity: 8 },
    { id: "vasuki", name: "Ruang Vasuki", capacity: 7 },
    { id: "tangga", name: "Tangga utama", capacity: 6 }, { id: "antareja", name: "Ruang Antareja", capacity: 6 },
    { id: "depan-bali", name: "Depan Kantor Bali", capacity: 3, site: "bali" as const }, { id: "dalam-bali", name: "Dalam Kantor Bali", capacity: 3, site: "bali" as const },
    { id: "ruang-ceo", name: "Ruang CEO", capacity: 7 }, { id: "ruang-md", name: "Ruang MD", capacity: 7 },
  ];
  const sizes = trial ? [[1, 1, 0], [0, 0, 0], [1, 0, 1], [1, 1, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]] : [[7, 5, 2], [7, 5, 2], [6, 3, 3], [6, 3, 3], [6, 2, 4], [3, 2, 1], [3, 1, 2], [6, 3, 3], [6, 3, 3]];
  return <ConsoleShell theme="admin" area="Admin Pra WAM" storageKey="dev-pohon" className={admin.shell} person={{ name: "Panitia Contoh", sub: "Werkudara" }}
    groups={[{ label: "Untuk peserta", items: [{ key: "pohon", label: "Christmas Tree Lighting", href: "/dev-preview/admin-pohon" }] }]} current="pohon" pageTitle="Christmas Tree Lighting">
    <PraWamTree initial={{
      setup: { sessionIds: ["00000000-0000-4000-8000-000000000601"], spots, rules: { ...DEFAULT_RULES, baliIds: ["s3"] }, guide: DEFAULT_GUIDE, showCount: false, revealed: false, revealedAt: null },
      migrated: true, drawnAt: drawn ? "2026-12-03T09:00:00Z" : null,
      pool: { total: query.lebih ? 44 : 52, men: 26, women: 26, unknown: 0, excluded: 6 },
      stats: drawn ? spots.map((spot, index) => ({ spotId: spot.id, size: sizes[index][0], men: sizes[index][1], women: sizes[index][2], unknown: 0, spun: trial ? 0 : Math.round(sizes[index][0] * 0.7) })) : [],
      bali: { total: 6, names: ["Komang Contoh", "Made Contoh", "Nyoman Contoh", "Putu Contoh", "Ketut Contoh", "Wayan Contoh"], spots: 2 },
      staff: ["Agus Contoh", "Bima Contoh", "Dewi Contoh", "Ketut Contoh", "Maya Contoh", "Rani Contoh"].map((name, index) => ({ id: `s${index}`, name, unit: index === 3 ? "" : "WNS" })),
      stale: false, units: ["MRP", "NMU", "TEE", "WNN", "WNS"], categories: ["dw", "intern", "karyawan"],
      sessions: [{ id: "00000000-0000-4000-8000-000000000601", title: "Christmas Tree Lighting (contoh)", startsAt: "2026-12-19T09:00:00Z", status: "terbit" }],
      demo: trial ? { startedAt: "2026-12-03T08:30:00Z", names: ["Rani Contoh", "Bima Contoh", "Dewi Contoh"] } : null, people: ["Agus Contoh", "Bima Contoh", "Dewi Contoh", "Maya Contoh", "Rani Contoh", "Sari Contoh"].map((name, index) => ({ id: `p${index}`, name })),
    }} groups={{ sessionIds: ["00000000-0000-4000-8000-000000000601"], announced: false, dresscode: "Merah atau hijau, aksen emas", album: "ctl", groups: [{ id: "kelompok-1", name: "Kelompok Bintang", jobdesk: "Menghias pohon utama\nMenyiapkan lampu", dresscode: "", memberIds: ["s0", "s1"] }] }} songs={{ sessionIds: ["00000000-0000-4000-8000-000000000601"], songs: [{ id: "lagu-1", title: "Lagu Contoh", by: "Paduan suara", lyrics: "Baris satu\nBaris dua\n\nBait dua baris satu" }] }} crumbs={[{ label: "Admin Pra WAM" }, { label: "Untuk peserta" }]} title="Christmas Tree Lighting" tvSrc="/dev-preview/treelight?layar=tv&buka=1" />
  </ConsoleShell>;
}
