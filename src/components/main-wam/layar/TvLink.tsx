"use client";

import { Tv } from "lucide-react";
import { ShellActions } from "@/components/main-wam/shell";
import { IconButton } from "@/components/main-wam/ui";

/**
 * The panitia's small button to a game's layar TV, at the end of the control's top bar. It opens outside the app: the address
 * (/layar/…) is not under /wam, so the installed app hands it to the phone's browser and the control stays where it was.
 */
export function TvLink({ path }: { path: string }) {
  return <ShellActions><IconButton icon={<Tv />} label="Buka layar TV di browser" title="Buka layar TV di browser" href={path} external /></ShellActions>;
}
