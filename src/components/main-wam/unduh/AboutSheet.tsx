"use client";

import { FileArchive, Image as ImageIcon, MapPin, Maximize2, ShieldCheck } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { IconBox, Sheet } from "@/components/main-wam/ui";
import css from "./unduh.module.css";

/** "Tentang unduhan": what a saved photo and a saved ZIP are, in plain words and honest about what a web app cannot do (keputusan 46). */
export function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const rows = [
    { icon: ImageIcon, title: t("unduh.about.one.title"), body: t("unduh.about.one.body") },
    { icon: FileArchive, title: t("unduh.about.many.title"), body: t("unduh.about.many.body") },
    { icon: Maximize2, title: t("unduh.about.size.title"), body: t("unduh.about.size.body") },
    { icon: MapPin, title: t("unduh.about.place.title"), body: t("unduh.about.place.body") },
    { icon: ShieldCheck, title: t("unduh.about.original.title"), body: t("unduh.about.original.body") },
  ];
  return <Sheet open={open} onClose={onClose} title={t("unduh.about.title")}>
    <ul className={css.about}>
      {rows.map(row => <li key={row.title} className={css.aboutItem}>
        <IconBox icon={row.icon} tone="primary" size={40} />
        <div className={css.aboutText}>
          <h3 className={css.aboutTitle}>{row.title}</h3>
          <p className={css.aboutBody}>{row.body}</p>
        </div>
      </li>)}
    </ul>
  </Sheet>;
}
