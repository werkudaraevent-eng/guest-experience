"use client";

import { Tv } from "lucide-react";
import { ShellActions } from "@/components/main-wam/shell";
import { IconButton } from "@/components/main-wam/ui";
import type { LayarGame } from "@/lib/main-wam/layar";
import { mainWamPath } from "@/lib/routes";

/** Lihat live, an icon without words at the end of a game's top bar: an extra, so it takes no room in the game itself (permintaan pemilik 26 Des 2026). */
export function LiveLink({ game }: { game: LayarGame }) {
  return <ShellActions><IconButton icon={<Tv />} label="Lihat live" title="Lihat live" href={mainWamPath.gameLive(game)} /></ShellActions>;
}
