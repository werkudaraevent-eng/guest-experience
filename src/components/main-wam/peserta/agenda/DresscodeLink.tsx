"use client";

import { ChevronRight } from "lucide-react";
import { DRESSCODE_ACTIVITIES, dresscodeActivityFor } from "@/lib/main-wam/dresscode";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { Pressable } from "@/components/main-wam/ui";
import css from "./dresscode-link.module.css";

/**
 * "Lihat contoh gaya" in Detail sesi's Dress code tip: to the activity's section of Dresscode dan bawaan (found from the
 * session's title), with three of its photos; to the top of the menu when no activity matches the title.
 */
export function DresscodeLink({ sessionTitle }: { sessionTitle: string }) {
  const t = useT();
  const id = dresscodeActivityFor(sessionTitle);
  const photos = (DRESSCODE_ACTIVITIES.find(activity => activity.id === id)?.photos ?? []).slice(0, 3);
  return <Pressable href={mainWamPath.dresscode(id ?? undefined)} className={css.link}>
    {photos.length > 0 && <span className={css.thumbs} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- small static local photos under /wam */}
      {photos.map(photo => <img key={photo.src} src={photo.src} width={34} height={44} alt="" />)}
    </span>}
    <span className={css.words}>{t("dresscode.session.link")}</span>
    <ChevronRight aria-hidden className={css.chevron} />
  </Pressable>;
}
