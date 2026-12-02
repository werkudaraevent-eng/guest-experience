"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, CircleAlert, Clock, Download, LoaderCircle, X } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Banner, Button, IconBox, Pill, ProgressBar, Sheet, Skeleton, type PillTone } from "@/components/main-wam/ui";
import { number, type Translate } from "@/lib/main-wam/i18n";
import { sizeUnits, type DownloadItem } from "@/lib/main-wam/unduh/parts";
import { DownloadRun, type FailKind, type PartState, type RunState } from "@/lib/main-wam/unduh/run";
import { browserDeps, defaultSaveMode } from "./browser";
import type { DownloadDemo } from "./types";
import css from "./unduh.module.css";

/*
 * The download sheet (keputusan 46): opens at once, a skeleton while the list of photos is counted, then "Menyiapkan bagian 2 dari 7 · 40 foto"
 * with a bar, every part's state in words, Batalkan, a button for the step that needs the person (iPhone: Simpan bagian N, Lanjut), and a calm
 * message when something fails with a retry for that part only. It is locked while it works: Batalkan is the way out.
 */

export type DownloadSource = {
  /** Names the ZIP files ("Fotoku", "Pemaparan departemen · Rina Lensa"). */
  label: string;
  /** The photos when they are known, or `load` to read the list first. */
  items?: readonly DownloadItem[];
  load?: (signal: AbortSignal) => Promise<{ items: DownloadItem[]; truncated?: boolean }>;
};

const sizeText = (lang: "id" | "en", bytes: number) => { const { value, unit } = sizeUnits(bytes); return `${number(lang, value, unit === "GB" ? 1 : 0)} ${unit}`; };

function failText(t: Translate, kind: FailKind | null, part: number | null, list: boolean): string {
  if (list) return kind === "offline" ? t("unduh.fail.listOffline") : kind === null ? t("unduh.fail.empty") : t("unduh.fail.listOther");
  const vars = { part: part ?? 1 };
  switch (kind) {
    case "offline": return t("unduh.fail.offline", vars);
    case "login": return t("unduh.fail.login");
    case "server": return t("unduh.fail.server", vars);
    default: return t("unduh.fail.other", vars);
  }
}

const PART_TONE: Record<PartState["status"], { tone: PillTone; key: "unduh.part.waiting" | "unduh.part.preparing" | "unduh.part.ready" | "unduh.part.saved" | "unduh.part.failed" }> = {
  menunggu: { tone: "neutral", key: "unduh.part.waiting" },
  menyiapkan: { tone: "primary", key: "unduh.part.preparing" },
  siap: { tone: "gold", key: "unduh.part.ready" },
  tersimpan: { tone: "success", key: "unduh.part.saved" },
  gagal: { tone: "error", key: "unduh.part.failed" },
};

function PartRow({ part }: { part: PartState }) {
  const t = useT();
  const { tone, key } = PART_TONE[part.status];
  const icon = part.status === "tersimpan" ? <Check /> : part.status === "gagal" ? <CircleAlert /> : part.status === "menyiapkan" ? <LoaderCircle className={css.spin} /> : part.status === "siap" ? <Download /> : <Clock />;
  return <li className={css.part} data-status={part.status}>
    <span className={css.partName}>{t("unduh.part.row", { part: part.index, n: part.photos })}</span>
    <Pill tone={tone} icon={icon}>{t(key)}</Pill>
  </li>;
}

/** The sheet for one run. Close it (after it ended) with `onClose`; while it works only Batalkan leaves. */
export function DownloadSheet({ run, onClose }: { run: DownloadRun; onClose: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const state: RunState = useSyncExternalStore(run.subscribe, run.getState, run.getState);
  const working = state.phase === "rencana" || state.phase === "jalan" || state.phase === "jeda";
  const many = state.parts.length > 1;
  const current = state.parts.find(part => part.status === "menyiapkan" || part.status === "siap" || part.status === "gagal") ?? state.parts.find(part => part.status === "menunggu") ?? state.parts.at(-1) ?? null;
  const saved = state.parts.filter(part => part.status === "tersimpan").length;
  const close = () => { if (working) run.cancel(); onClose(); };
  /** Batalkan: everything stops and the sheet says so (it is closed with Selesai). */
  const cancel = () => run.cancel();

  const footer = (() => {
    if (state.phase === "selesai" || state.phase === "batal") return <Button block onClick={close}>{t("unduh.done.close")}</Button>;
    if (state.phase === "gagal") return <Button block variant="secondary" onClick={close}>{t("ui.close")}</Button>;
    const stop = <Button block variant="text" onClick={cancel}>{t("unduh.sheet.cancel")}</Button>;
    if (state.phase === "jeda" && current) return <div className={css.actions}>
      <Button block onClick={() => void run.retry()}>{many ? t("unduh.sheet.retry", { part: current.index }) : t("unduh.sheet.retryOne")}</Button>{stop}
    </div>;
    if (state.awaiting === "simpan" && current) return <div className={css.actions}>
      <Button block icon={Download} onClick={() => void run.saveHeld()}>{many ? t("unduh.sheet.saveHeld", { part: current.index, parts: state.parts.length }) : t("unduh.sheet.saveHeldOne")}</Button>
      <p className={css.note}>{t("unduh.sheet.saveHeldNote")}</p>{stop}
    </div>;
    if (state.awaiting === "lanjut") return <div className={css.actions}>
      <Button block onClick={() => run.continueNext()}>{t("unduh.sheet.next")}</Button>{stop}
    </div>;
    return stop;
  })();

  let body: ReactNode;
  if (state.phase === "rencana") {
    body = <div className={css.sheet} aria-busy="true">
      <p className={css.activity} role="status">{t("unduh.sheet.counting")}</p>
      <div className={css.skeletons} aria-hidden><Skeleton width="100%" height={12} /><Skeleton width="72%" height={12} /><Skeleton shape="block" width="100%" height={56} /></div>
    </div>;
  } else if (state.phase === "gagal") {
    body = <div className={css.sheet}><Banner tone={state.error === "offline" ? "offline" : "error"}>{failText(t, state.error, null, true)}</Banner></div>;
  } else if (state.phase === "selesai") {
    body = <div className={css.sheet}>
      <div className={css.done} role="status">
        <IconBox icon={Check} tone="success" size={64} round />
        <h3 className={css.doneTitle}>{many ? t("unduh.done.titleMany") : t("unduh.done.title")}</h3>
        <p className={css.doneBody}>{t("unduh.done.body", { n: state.photos - state.skipped, parts: state.parts.filter(part => part.status === "tersimpan").length || 1 })}</p>
        {state.skipped > 0 && <p className={css.lead}>{t("unduh.done.skipped", { n: state.skipped })}</p>}
        {state.truncated && <p className={css.lead}>{t("unduh.cut", { n: state.photos })}</p>}
      </div>
    </div>;
  } else if (state.phase === "batal") {
    body = <div className={css.sheet}>
      <div className={css.done} role="status">
        <IconBox icon={X} tone="neutral" size={64} round />
        <h3 className={css.doneTitle}>{t("unduh.cancelled.title")}</h3>
        <p className={css.doneBody}>{saved ? t("unduh.cancelled.body") : t("unduh.cancelled.bodyNone")}</p>
      </div>
    </div>;
  } else if (current) {
    const preparing = many ? t("unduh.sheet.preparing", { part: current.index, parts: state.parts.length, n: current.photos }) : t("unduh.sheet.preparingOne", { n: current.photos });
    const activity = state.awaiting === "simpan" ? `${t("unduh.part.row", { part: current.index, n: current.photos })} · ${t("unduh.part.ready")}`
      : state.awaiting === "lanjut" ? t("unduh.sheet.nextNote", { part: saved })
        : state.phase === "jeda" ? `${t("unduh.part.row", { part: current.index, n: current.photos })} · ${t("unduh.part.failed")}`
          : preparing;
    const complete = current.status === "siap" || current.status === "tersimpan" || state.awaiting === "lanjut";
    body = <div className={css.sheet}>
      <p className={css.activity} role="status">{activity}</p>
      {state.phase === "jeda" && <Banner tone={state.error === "offline" ? "offline" : "error"}>{failText(t, state.error, current.index, false)}</Banner>}
      <ProgressBar value={complete ? current.photos : current.done} max={Math.max(1, current.photos)} label={t("unduh.sheet.progressLabel")} valueText={t("unduh.sheet.progressValue", { done: complete ? current.photos : current.done, n: current.photos })} />
      <p className={css.lead}>{t("unduh.sheet.summary", { n: state.photos, size: sizeText(lang, state.bytes) })}</p>
      {many && <p className={css.lead}>{t("unduh.sheet.split", { parts: state.parts.length })}</p>}
      {many && state.parts.length <= 10 && <ul className={css.parts} aria-label={t("unduh.part.list")}>{state.parts.map(part => <PartRow key={part.index} part={part} />)}</ul>}
      {many && state.parts.length > 10 && <p className={css.lead}>{t("unduh.part.row", { part: current.index, n: current.photos })} · {saved}/{state.parts.length} {t("unduh.part.saved").toLowerCase()}</p>}
      {state.truncated && <p className={css.lead}>{t("unduh.cut", { n: state.photos })}</p>}
      {state.mode !== "ketuk" && <p className={css.note}>{t("unduh.sheet.keepOpen")}</p>}
    </div>;
  } else {
    body = <div className={css.sheet} />;
  }

  return <Sheet open onClose={close} title={t("unduh.sheet.title")} locked={working} footer={footer}>{body}</Sheet>;
}

/**
 * Owns the one download sheet of a screen: `start(source)` makes the run and begins it in the very turn of the tap (a file dialog needs that),
 * `node` is the sheet to put in the screen. `demo` stands in for the browser's pieces (previews and tests).
 */
export function useDownloadHost(demo?: DownloadDemo) {
  const [run, setRun] = useState<DownloadRun | null>(null);
  const current = useRef<DownloadRun | null>(null);
  const demoRef = useRef(demo);
  useEffect(() => { demoRef.current = demo; });
  useEffect(() => () => current.current?.cancel(), []);
  const start = useCallback((source: DownloadSource) => {
    current.current?.cancel();
    const forced = demoRef.current?.mode;
    const next = new DownloadRun({ label: source.label, items: source.items, load: source.load, mode: forced ? () => forced : defaultSaveMode }, browserDeps(demoRef.current?.deps));
    current.current = next;
    setRun(next);
    void next.start();
  }, []);
  const close = useCallback(() => { current.current = null; setRun(null); }, []);
  return { start, active: run !== null, node: run ? <DownloadSheet key="download" run={run} onClose={close} /> : null };
}

export type DownloadHost = ReturnType<typeof useDownloadHost>;
