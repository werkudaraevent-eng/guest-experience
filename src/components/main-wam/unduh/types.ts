import type { DownloadItem } from "@/lib/main-wam/unduh/parts";
import type { RunDeps, SaveMode } from "@/lib/main-wam/unduh/run";

/**
 * Previews and tests: the download without a server. `deps` replace the browser's pieces (a fake fetch, a download that only records), and
 * `all` answers "select all" and "Unduh semua" with a sample list (null = what is on screen) instead of the id-list routes.
 */
export type DownloadDemo = {
  deps?: Partial<RunDeps>;
  all?: (scope: "fotoku" | "ditandai" | "album", id?: string) => DownloadItem[] | null;
  /** How long the sample id list takes to come (ms), to see the sheet's skeleton. */
  delay?: number;
  /** Forces the way parts are saved (the preview of the iPhone's tap per part on a desktop). */
  mode?: SaveMode;
};
