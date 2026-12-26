"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Ellipsis, Info, LayoutGrid, ListChecks, X } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { ShellActions } from "@/components/main-wam/shell";
import { ActionBar, Button, IconButton, List, ListRow, Sheet, Spinner, SrOnly, useToast } from "@/components/main-wam/ui";
import { isDemoFile } from "@/lib/main-wam/momen/viewer";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";
import { AboutSheet } from "./AboutSheet";
import type { DownloadHost } from "./DownloadSheet";
import type { Selection } from "./useSelection";
import { useSingleSave } from "./useSingleSave";
import css from "./unduh.module.css";

/*
 * Everything select mode puts around a grid (keputusan 46): the Pilih / Batal buttons and the info icon in the top bar, the bar under the grid
 * ("N dipilih" · menu · Unduh), the menu (select all in the album or tab, select what shows, clear), and Tentang unduhan. The grid itself
 * (SelectTile, `select`) stays the tab's: this layer only needs the photos on screen and a way to read the ids of everything.
 */

export type SelectScope = {
  /** What the menu calls "all": the event's photos, this album, My photos, or Tagged. */
  allKey: "unduh.menu.allEvent" | "unduh.menu.allAlbum" | "unduh.menu.allMine" | "unduh.menu.allTagged";
  /** How many photos there are in all, as far as the screen knows (shown under the menu row). */
  total: number | null;
  /** Reads the ids of all of them (the light id list); previews give a sample list. */
  loadAll: (signal: AbortSignal) => Promise<{ items: DownloadItem[]; truncated?: boolean }>;
  /** Names the ZIP files made from a selection. */
  zipLabel: string;
};

export function SelectLayer({ select, shown, scope, host }: { select: Selection; shown: DownloadItem[]; scope: SelectScope; host: DownloadHost }) {
  const t = useT();
  const toast = useToast();
  const single = useSingleSave();
  const [menu, setMenu] = useState(false);
  const [about, setAbout] = useState(false);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const reader = useRef<AbortController | null>(null);

  // Escape leaves select mode when nothing else is open (a sheet takes the key first).
  useEffect(() => {
    if (!select.active) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector("dialog[open]")) select.exit(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [select]);
  useEffect(() => () => reader.current?.abort(), []);
  // A prepared photo belongs to the selection that made it.
  const only = select.count === 1 ? select.items[0] : null;
  const { reset } = single;
  useEffect(() => { reset(); }, [only?.id, reset]);

  async function selectAll() {
    reader.current?.abort();
    const controller = new AbortController();
    reader.current = controller;
    setReading(true); setFailed(false);
    try {
      const { items, truncated } = await scope.loadAll(controller.signal);
      if (controller.signal.aborted) return;
      select.add(items);
      setMenu(false);
      toast.show({ text: t("unduh.menu.done", { n: items.length }), sub: truncated ? t("unduh.menu.cut", { n: items.length }) : undefined });
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setReading(false);
    }
  }

  function download() {
    if (only) { void single.save({ url: only.url, takenAt: only.takenAt, id: only.id, plain: isDemoFile(only.url) }); return; }
    host.start({ label: scope.zipLabel, items: select.items });
  }

  const count = select.count;
  const single_ready = single.state === "ready";
  return <>
    {!select.active && shown.length > 0 && <ShellActions>
      <Button size="m" variant="tonal" onClick={() => select.enter()}>{t("unduh.select")}</Button>
    </ShellActions>}
    {select.active && <ShellActions>
      <IconButton icon={Info} label={t("unduh.aboutOpen")} title={t("unduh.aboutOpen")} onClick={() => setAbout(true)} />
      <Button size="m" variant="secondary" onClick={() => select.exit()}>{t("unduh.exit")}</Button>
    </ShellActions>}

    {select.active && <>
      <p role="status" aria-live="polite"><SrOnly>{count ? t("unduh.bar.live", { n: count }) : t("unduh.grid.hint")}</SrOnly></p>
      <ActionBar className={css.bar}>
        <div className={css.barRow} role="group" aria-label={t("unduh.bar.label")}>
          <p className={css.count} data-empty={count ? undefined : "true"}>{count ? t("unduh.bar.count", { n: count }) : t("unduh.bar.empty")}</p>
          <IconButton icon={Ellipsis} variant="tonal" label={t("unduh.bar.menu")} title={t("unduh.bar.menu")} onClick={() => { setFailed(false); setMenu(true); }} />
          <Button className={css.barButton} icon={Download} disabled={!count} loading={single.state === "busy"} loadingLabel={t("unduh.single.preparing")} onClick={download}>
            {single_ready ? t("unduh.single.shareAgain") : count === 1 ? t("unduh.bar.saveOne") : t("unduh.bar.download")}
          </Button>
        </div>
        {single_ready && <p className={css.note} role="status">{t("unduh.single.shareAgainNote")}</p>}
      </ActionBar>
    </>}

    <Sheet open={menu} onClose={() => { reader.current?.abort(); setReading(false); setMenu(false); }} title={t("unduh.menu.title")} flush>
      <List plain label={t("unduh.menu.title")}>
        <ListRow icon={<ListChecks />} title={t(scope.allKey)} sub={scope.total !== null ? t("unduh.menu.allSub", { n: scope.total }) : undefined} chevron={false}
          disabled={reading} trailing={reading ? <Spinner size={20} label={t("unduh.menu.loading")} /> : undefined} onClick={() => void selectAll()} />
        <ListRow icon={<LayoutGrid />} title={t("unduh.menu.shown")} sub={t("unduh.menu.shownSub", { n: shown.length })} chevron={false} disabled={reading || !shown.length}
          onClick={() => { select.add(shown); setMenu(false); }} />
        <ListRow icon={<X />} title={t("unduh.menu.clear")} chevron={false} disabled={reading || !count} onClick={() => { select.clear(); setMenu(false); }} />
      </List>
      {failed && <p className={css.menuError} role="alert">{t("unduh.menu.failed")}</p>}
    </Sheet>
    <AboutSheet open={about} onClose={() => setAbout(false)} />
  </>;
}
