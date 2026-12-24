import { CircleAlert, CircleCheck, UsersRound } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ListRow, PageHeader, RowList, StatCard, StatRow } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { activeModules, moduleInfo } from "@/lib/main-wam/modules";
import { mainWamModeLabels, type MainWamSettings } from "@/lib/main-wam/types";
import { dateRange } from "@/lib/pra-wam/about";
import { mainWamAdminPath } from "@/lib/routes";
import { wamAcaraCrumbs, wamAcaraSection } from "./sections";
import type { ReadinessItem } from "@/lib/server/main-wam/admin/readiness";

export type WamAcaraHomeView = {
  settings: Pick<MainWamSettings, "mode" | "modules" | "event">;
  testers: number;
  staff: { count: number; migrated: boolean };
  /** Main WAM shown in the app by the super admin (KONTRAK §14). */
  shown: boolean;
  /** "Yang belum beres": what participants would miss, counted from the database (absent in previews). */
  todo?: ReadinessItem[];
};

/**
 * Admin WAM 2026 → Ringkasan (20 Nov 2026, KONTRAK §15): where Main WAM stands (mode, modules, Panitia WAM,
 * penguji; a note while it is hidden in the app) and a way into every part. The page reads; this draws (and the
 * dev-preview draws it with sample numbers).
 */
export function WamAcaraHome({ settings, testers, staff, shown, todo = [] }: WamAcaraHomeView) {
  const on = activeModules(settings.modules).filter(key => key !== "silent" && key !== "absen" && key !== "voting");
  const modulesNote = on.length ? on.map(key => moduleInfo[key].label).join(", ") : "Belum ada modul";
  const event = settings.event;
  const subtitle = [event.name, event.startDate && event.endDate ? dateRange(event.startDate, event.endDate) : ""].filter(Boolean).join(" · ");
  return <>
    <PageHeader crumbs={wamAcaraCrumbs("ringkasan")} title={wamAcaraSection("ringkasan").label} subtitle={subtitle || "Aplikasi selama acara WAM."} />
    {!staff.migrated && <Notice tone="warning">Panitia WAM menunggu migrasi <code>202611200603</code> (admin_wam_acara). Sampai itu WAM 2026 belum punya panitia, dan hanya super admin yang bisa membuka {WAM_EVENT_ADMIN_LABEL}.</Notice>}
    {!shown && <Notice tone="info">WAM 2026 masih tersembunyi di aplikasi: /wam selalu membuka Pra WAM, dan notifikasinya hanya sampai ke penguji dan Panitia WAM. Super admin yang menampilkannya (Super admin → Halaman utama). Admin ini tidak terpengaruh.</Notice>}

    <StatRow label="Angka penting">
      <StatCard label="Mode acara" value={mainWamModeLabels[settings.mode]} note={settings.mode === "semua" ? "Terbuka untuk semua orang" : settings.mode === "uji" ? "Hanya penguji" : "WAM 2026 belum dibuka"} href={mainWamAdminPath.settings} />
      <StatCard label="Modul aktif" value={on.length} note={modulesNote} href={mainWamAdminPath.settings} />
      <StatCard label="Panitia WAM" value={staff.count} icon={<UsersRound size={18} />} note={staff.migrated ? "Terpisah dari panitia Pra WAM" : "Menunggu migrasi"} href={mainWamAdminPath.committee} />
      <StatCard label="Penguji" value={testers} note="Di luar Panitia WAM" href={mainWamAdminPath.settings} />
    </StatRow>

    {/* In place of "Semua bagian", which repeated the side menu (owner, 24 Dec 2026): what is still missing, open items first. */}
    {todo.length > 0 && <Card title="Yang belum beres" id="belum-beres">
      <RowList label="Yang belum beres">{[...todo].sort((a, b) => Number(a.done) - Number(b.done)).map(item =>
        <ListRow key={item.key} icon={item.done ? <CircleCheck size={18} /> : <CircleAlert size={18} />} tone={item.done ? "ok" : "warn"} title={item.title} sub={item.note} href={item.href} />)}
      </RowList>
    </Card>}
  </>;
}
