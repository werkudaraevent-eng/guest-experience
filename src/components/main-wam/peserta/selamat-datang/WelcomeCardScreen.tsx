"use client";

import { noteChange } from "@/lib/main-wam/changes";
import Link from "next/link";
import { useEffect } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import type { WelcomeText } from "@/lib/main-wam/kiriman";
import { mainWamApi } from "@/lib/routes";
import { WelcomeCard } from "./WelcomeCard";
import css from "./selamat-datang.module.css";

/** The welcome card's screen: on the phone it counts as opened (its Beranda card goes), not when a link to it is fetched ahead. */
export function WelcomeCardScreen({ name, text, homeHref, opened = false, preview = false }: {
  name: string;
  text: WelcomeText;
  homeHref: string;
  /** Opened before: the card lies open at once. */
  opened?: boolean;
  /** dev-preview: nothing is told to the server. */
  preview?: boolean;
}) {
  useEffect(() => {
    if (opened || preview) return;
    noteChange("POST");
    void fetch(mainWamApi.specialOpened, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "kamar" }) }).then(() => noteChange("POST"), () => undefined);
  }, [opened, preview]);
  return <ScreenContent>
    <WelcomeCard name={name} text={text} unfold={!opened} />
    <Link className={css.close} href={homeHref}>Tutup kartu</Link>
  </ScreenContent>;
}
