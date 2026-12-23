"use client";

import { Cookie, Leaf } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { NavigatorPhotoHint } from "@/components/main-wam/poin/PointHint";
import { EyebrowLabel, List, ListRow } from "@/components/main-wam/ui";
import { mainWamPath } from "@/lib/routes";
import css from "./beranda.module.css";

/**
 * Navigator WAM on Beranda (23 Des 2026, prototipe intern-kru layar 1): where Misi and Klasemen sit for a participant,
 * the two things only a Navigator does (Cemilan peserta, Bantu isi jejak karbon) as kit rows, and one quiet line that
 * their Momen photos show for everyone without points. Their own Agenda (with notes) is the Agenda tab.
 */
export function NavigatorShortcuts() {
  const t = useT();
  return <section className={css.navigator}>
    <EyebrowLabel as="h2">{t("navigator.label")}</EyebrowLabel>
    <List label={t("navigator.label")}>
      <ListRow icon={<Cookie />} title={t("navigator.screen.snacks")} sub={t("navigator.home.snacksSub")} href={mainWamPath.navigatorSnacks} />
      <ListRow icon={<Leaf />} title={t("navigator.screen.carbon")} sub={t("navigator.home.carbonSub")} href={mainWamPath.navigatorCarbon} />
    </List>
    <NavigatorPhotoHint where="beranda" />
  </section>;
}
