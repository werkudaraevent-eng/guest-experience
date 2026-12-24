import { BedDouble } from "lucide-react";
import { ConsoleButtonLink } from "@/components/console";
import { mainWamAdminPath } from "@/lib/routes";
import css from "./isi.module.css";

/**
 * What Kuesioner → Kamar (Admin Pra WAM) shows since 24 Dec 2026: rooms are arranged in one place,
 * Admin WAM 2026 → Kamar, so nobody edits them in two. Kept here, in Main WAM's admin, because
 * Admin Pra WAM itself names no Main WAM address (pra-wam-hides-main-wam.test.ts).
 */
export function RoomsMovedNotice() {
  return <div className={css.empty}>
    <BedDouble size={24} aria-hidden />
    <h2>Kamar sekarang diatur di Admin WAM 2026</h2>
    <p>Pembagian kamar, pindah dan tukar orang, usulan otomatis, dan terbit ke peserta ada di satu tempat: Admin WAM 2026, menu Kamar.</p>
    <div className={css.emptyActions}>
      <ConsoleButtonLink variant="primary" href={mainWamAdminPath.rooms} icon={<BedDouble size={18} aria-hidden />}>Buka Kamar di Admin WAM 2026</ConsoleButtonLink>
    </div>
  </div>;
}
