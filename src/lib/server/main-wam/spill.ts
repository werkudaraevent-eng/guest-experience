import "server-only";
import type { SpillSettings } from "@/lib/main-wam/types";
import { readMainWamSettings } from "./settings";

/** The closed spill of Gelar Karya (src/lib/main-wam/spill.ts), or undefined while it is open. */
export async function spillNow(): Promise<SpillSettings | undefined> {
  return (await readMainWamSettings()).moduleConfig?.spill;
}
