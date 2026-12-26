"use client";

import { createContext, useContext, type ReactNode } from "react";
import { teamPicture, type TeamPhotoUrls } from "@/lib/main-wam/kelompok-gambar";
import css from "./team-image.module.css";

const TeamPhotosContext = createContext<TeamPhotoUrls>({});

/** The kelompok's uploaded photos for every badge inside: once around the app's frame, once around a TV screen. */
export function TeamPhotosProvider({ photos, children }: { photos: TeamPhotoUrls | undefined; children: ReactNode }) {
  return <TeamPhotosContext.Provider value={photos ?? {}}>{children}</TeamPhotosContext.Provider>;
}

/**
 * A kelompok's face, filling its (positioned, clipped) parent: the team's own photo over its standard picture, so a photo that is
 * missing, loading or failing leaves the standard picture. Decorative: the parent carries the name. Nothing for an unknown kelompok.
 */
export function TeamImage({ number }: { number: number }) {
  const photo = useContext(TeamPhotosContext)[number];
  const picture = teamPicture(number);
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element -- a small file, shown as it is */}
    {picture && <img className={css.image} src={picture} alt="" width={384} height={384} decoding="async" />}
    {/* eslint-disable-next-line @next/next/no-img-element -- a private photo behind the app's redirect */}
    {photo && <img className={css.image} src={photo} alt="" loading="lazy" decoding="async" data-foto="" />}
  </>;
}
