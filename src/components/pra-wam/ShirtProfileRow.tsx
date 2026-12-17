import type { ShirtState } from "@/lib/pra-wam/shirt-size";
import own from "./akun.module.css";

/**
 * One line of Profil → Data diri (17 Des 2026): the person's shirt size, with "Pilih" or "Ubah" while
 * the window is open. Nothing once it is not open and nothing was chosen, so Profil never shows a
 * line that cannot be acted on.
 */
export function ShirtProfileRow({ size, state, href }: { size: string | null; state: ShirtState; href: string }) {
  const open = state === "buka";
  if (!size && !open) return null;
  return <div className={own.item}>
    <dt>Ukuran kaos</dt>
    <dd>
      {size ?? <span className={own.unset}>Belum dipilih</span>}
      {open && <a href={href}>{size ? "Ubah" : "Pilih"}</a>}
    </dd>
  </div>;
}
