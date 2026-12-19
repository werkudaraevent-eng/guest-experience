import type { ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, type IconName } from "../../../ui";
import s from "./klasemen.module.css";

/** Status 32 px seperti komponen Status desain: ikon 24 dan Label 12. Hanya penanda, tidak bisa diketuk. */
export function Status({ nada = "netral", ikon, children }: { nada?: "netral" | "primary" | "sukses"; ikon: IconName | ReactNode; children: ReactNode }) {
  const kelas = nada === "primary" ? `${s.status} ${s.statusPrimary}` : nada === "sukses" ? `${s.status} ${s.statusSukses}` : s.status;
  return (
    <span className={kelas}>
      {typeof ikon === "string" ? <Ikon nama={ikon as IconName} /> : ikon}
      <span className={teks.label}>{children}</span>
    </span>
  );
}

/** Pesan latar surface-2: ikon 24 dan Body S (Hadiah, Aturan WLM). */
export function Pesan({ ikon, children }: { ikon: IconName; children: ReactNode }) {
  return (
    <div className={s.pesan}>
      <Ikon nama={ikon} />
      <p className={teks.bodyS}>{children}</p>
    </div>
  );
}
