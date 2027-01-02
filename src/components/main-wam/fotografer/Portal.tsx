"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, ImagePlus, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";
import { useKnown, useLang, useT } from "@/components/main-wam/i18n";
import { Banner, Button, ConfirmDialog, EmptyState, Pill, ProgressBar, Sheet, Skeleton, ToastProvider, useToast } from "@/components/main-wam/ui";
import { AUTO_ALBUM, clockOf } from "@/lib/main-wam/fotografer/album";
import type { AlbumChoice, PhotographerPhotoItem } from "@/lib/main-wam/fotografer/types";
import { clientIdOf } from "@/lib/main-wam/fotografer/client-id";
import { MAX_SOURCE_BYTES, PHOTOS_PER_UPLOAD } from "@/lib/main-wam/fotografer/limits";
import { shortDate } from "@/lib/main-wam/i18n";
import { wibDate } from "@/lib/main-wam/rundown";
import { photographerPortalApi } from "@/lib/routes";
import type { OwnPage, PortalAlbumCount, PortalState } from "@/lib/server/main-wam/fotografer/portal";
import { portalJson, portalNetwork } from "./upload/api";
import { PortalUploader, type Answer, type EngineDeps, type EngineSnapshot, type UploadItem } from "./upload/engine";
import { browserLedger } from "./upload/ledger";
import { isPhotoFile, preparePhotographerPhoto } from "./upload/prepare";
import css from "./portal.module.css";

/*
 * The photographers' portal (keputusan 43): /wam2026/fotografer/<link>, for photographers from outside the company. No
 * account, no app frame. One page with one thing to do (owner, 28 Dec 2026: "buat jadi 1 saja agar fotografer menunya simple dan
 * mereka tidak lupa"): pick photos (or drop them, folders too). No album to choose: the server files each photo under the day it
 * was taken. Watch them go three at a time, retry what failed, and see (and delete) what was sent, by day. Photos show in the
 * app's Galeri at once. On a laptop the upload stands beside the photos and the whole page takes a drop (owner, 2 Jan 2027). Phone and desktop, Indonesian only (the page that serves it says so). The kit's tokens and components, like the rest of Main WAM.
 */

/** Previews: no requests; `items` are shown as the queue, `photos` as the grid, `fake` runs a pretend upload. */
export type PortalDemo = { items?: UploadItem[]; photos?: PhotographerPhotoItem[]; counts?: PortalAlbumCount[]; fake?: boolean; loading?: boolean; failed?: boolean; };

export type PortalProps = { link: string; state: PortalState; demo?: PortalDemo };

const QUEUE_SHOWN = 40;
/** The rows worth showing: what failed and what is going out now. Finished photos are in the grid below, waiting ones are a number. */
const needsEyes = (item: UploadItem) => item.state === "gagal" || item.state === "mengirim" || item.state === "disiapkan";

/* ── The engine, once per page ───────────────────────────────────────────────────────────────── */

function useUploader(link: string, demo: boolean, fake: boolean, say: EngineDeps["say"]) {
  const uploader = useMemo(() => {
    const preview = typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? { create: (blob: Blob) => URL.createObjectURL(blob), revoke: (url: string) => URL.revokeObjectURL(url) } : undefined;
    const deps: EngineDeps = fake ? fakeDeps(say) : {
      ...portalNetwork(link), prepare: preparePhotographerPhoto, clientId: clientIdOf, ledger: browserLedger(link), preview, say,
    };
    return demo && !fake ? null : new PortalUploader(deps);
    // The words come from the page's language at the time the page opens; a changed language changes the next messages only through `say`.
  }, [link, demo, fake, say]);
  const empty = useMemo<EngineSnapshot>(() => ({ items: [], counts: { menunggu: 0, disiapkan: 0, mengirim: 0, selesai: 0, dilewati: 0, gagal: 0 }, active: 0, invalid: false }), []);
  const snapshot = useSyncExternalStore(uploader ? uploader.subscribe : () => () => undefined, uploader ? uploader.snapshot : () => empty, () => empty);
  return { uploader, snapshot };
}

/** A pretend upload for previews: no canvas, no network, a few seconds per photo. */
function fakeDeps(say: EngineDeps["say"]): EngineDeps {
  const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
  const seen = new Set<string>();
  return {
    prepare: async file => { await wait(250); return { besar: new Blob([new Uint8Array(1_400_000)], { type: "image/jpeg" }), sedang: new Blob([new Uint8Array(40_000)], { type: "image/jpeg" }), kecil: new Blob([new Uint8Array(9_000)], { type: "image/jpeg" }), width: 2560, height: 1707, takenAt: new Date(file.lastModified || Date.now()).toISOString() }; },
    start: async input => { await wait(120); return { status: 200, message: "", data: { kind: "unggah", id: input.clientId, token: "1.x", uploads: { besar: "fake:besar", sedang: "fake:sedang", kecil: "fake:kecil" } } }; },
    put: async (_url, body, onProgress) => { for (let step = 1; step <= 5; step++) { await wait(120 + body.size / 20_000); onProgress(step / 5); } return 200; },
    confirm: async input => { await wait(120); return { status: 200, message: "", data: { id: input.clientId } }; },
    clientId: clientIdOf, ledger: { has: id => seen.has(id), add: id => { seen.add(id); }, size: () => seen.size }, say, parallel: 3,
  };
}

/* ── Picking files ───────────────────────────────────────────────────────────────────────────── */

type Entry = { isFile: boolean; isDirectory: boolean; file?: (done: (file: File) => void, fail: () => void) => void; createReader?: () => { readEntries: (done: (entries: Entry[]) => void, fail: () => void) => void } };

/** Everything a drop holds: files, and the files inside folders (one level at a time, as the browser hands them out). */
async function filesOfDrop(data: DataTransfer): Promise<File[]> {
  const items = Array.from(data.items ?? []);
  const entries = items.map(item => (item as DataTransferItem & { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry?.() ?? null);
  if (!entries.length || entries.every(entry => !entry)) return Array.from(data.files);
  const out: File[] = [];
  const walk = async (entry: Entry, depth: number): Promise<void> => {
    if (entry.isFile && entry.file) out.push(await new Promise<File>((resolve, reject) => entry.file!(resolve, reject)));
    else if (entry.isDirectory && entry.createReader && depth < 6) {
      const reader = entry.createReader();
      // readEntries answers in batches until it answers none.
      for (;;) {
        const batch = await new Promise<Entry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) break;
        for (const child of batch) await walk(child, depth + 1);
      }
    }
  };
  for (const entry of entries) if (entry) await walk(entry, 0);
  return out;
}

/* ── Small pieces ────────────────────────────────────────────────────────────────────────────── */

export function QueueRow({ item, onRetry, onRemove }: { item: UploadItem; onRetry: () => void; onRemove: () => void }) {
  const t = useT();
  const known = useKnown();
  const words: Record<UploadItem["state"], string> = {
    menunggu: t("fotografer.q.waiting"), disiapkan: t("fotografer.q.preparing"), mengirim: t("fotografer.q.sending", { percent: Math.round(item.progress * 100) }),
    selesai: t("fotografer.q.done"), dilewati: t("fotografer.q.skipped"), gagal: t("fotografer.q.failed"),
  };
  return <li className={css.qrow} data-state={item.state}>
    <span className={css.qthumb} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small picture made in this browser (object URL) */}
      {item.preview ? <img src={item.preview} alt="" /> : item.state === "gagal" ? <AlertTriangle /> : item.state === "selesai" || item.state === "dilewati" ? <Check /> : <LoaderCircle className={css.spin} />}
    </span>
    <span className={css.qtext}>
      <span className={css.qname}>{item.name}</span>
      <span className={css.qstate}>{item.state === "gagal" && item.error ? `${words.gagal} · ${known(item.error)}` : words[item.state]}</span>
      {(item.state === "disiapkan" || item.state === "mengirim") && <span className={css.qbar} role="progressbar" aria-label={item.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)}><span style={{ width: `${Math.round(item.progress * 100)}%` }} /></span>}
    </span>
    {item.state === "gagal" && <span className={css.qactions}>
      <Button variant="tonal" size="m" icon={RotateCcw} onClick={onRetry}>{t("fotografer.q.retry")}</Button>
      <Button variant="text" size="m" onClick={onRemove}>{t("fotografer.q.remove")}</Button>
    </span>}
  </li>;
}

/** The sheet that picks the album: Umum, then each day with its sessions. */
export function AlbumSheet({ open, onClose, choices, value, onPick }: { open: boolean; onClose: () => void; choices: AlbumChoice[]; value: string; onPick: (key: string) => void }) {
  const t = useT();
  const groups = useMemo(() => {
    const out: { heading: string | null; day: string | null; rows: AlbumChoice[] }[] = [];
    for (const choice of choices) {
      const last = out.at(-1);
      if (choice.kind === "umum") out.push({ heading: null, day: null, rows: [choice] });
      else if (choice.kind === "hari") out.push({ heading: choice.day, day: choice.day, rows: [choice] });
      else if (last) last.rows.push(choice);
    }
    return out;
  }, [choices]);
  const { lang } = useLang();
  return <Sheet open={open} onClose={onClose} title={t("fotografer.album.sheetTitle")} subtitle={t("fotografer.album.sheetNote")}>
    <div className={css.albums}>
      {groups.map(group => <section key={group.day ?? "umum"} className={css.albumGroup} aria-label={group.day ? shortDate(lang, group.day) : t("fotografer.album.umum")}>
        {group.rows.map(choice => <button key={choice.key} type="button" className={css.albumRow} data-selected={choice.key === value ? "true" : "false"} data-kind={choice.kind} aria-pressed={choice.key === value}
          onClick={() => { onPick(choice.key); onClose(); }}>
          <span className={css.albumText}><span className={css.albumTitle}>{choice.title}</span><span className={css.albumSub}>{choice.subtitle}</span></span>
          {choice.key === value && <Check aria-hidden />}
        </button>)}
      </section>)}
    </div>
  </Sheet>;
}

/* ── The page ────────────────────────────────────────────────────────────────────────────────── */

/** The photos in the order they come (newest first), one group per WIB day. */
function byDay(items: readonly PhotographerPhotoItem[]): { day: string; items: PhotographerPhotoItem[] }[] {
  const groups: { day: string; items: PhotographerPhotoItem[] }[] = [];
  for (const item of items) {
    const day = wibDate(item.takenAt);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item); else groups.push({ day, items: [item] });
  }
  return groups;
}

function PortalBody({ link, state, demo }: PortalProps) {
  const t = useT();
  const toast = useToast();
  const { lang } = useLang();
  const say = useCallback<EngineDeps["say"]>(key => t(`fotografer.say.${key}` as "fotografer.say.cannotOpen"), [t]);
  const isDemo = !!demo;
  const { uploader, snapshot: live } = useUploader(link, isDemo, !!demo?.fake, say);
  const demoItems = demo?.items;
  const snapshot = useMemo<EngineSnapshot>(() => {
    if (!demoItems) return live;
    const counts = { menunggu: 0, disiapkan: 0, mengirim: 0, selesai: 0, dilewati: 0, gagal: 0 };
    for (const item of demoItems) counts[item.state]++;
    return { items: demoItems, counts, active: counts.menunggu + counts.disiapkan + counts.mengirim, invalid: false };
  }, [demoItems, live]);

  const [over, setOver] = useState(false);
  /** New photos of the last pick that were over the limit: they wait for the next one. */
  const [left, setLeft] = useState(0);
  const files = useRef<HTMLInputElement>(null);

  /* The photographer's own photos. */
  const [own, setOwn] = useState<{ items: PhotographerPhotoItem[]; next: string | null; total: number | null; counts: PortalAlbumCount[]; status: "loading" | "ok" | "failed" | "waiting" }>(() => ({
    items: demo?.photos ?? [], next: null, total: demo?.photos ? (demo.counts?.reduce((sum, row) => sum + row.photos, 0) ?? demo.photos.length) : null, counts: demo?.counts ?? state.counts,
    status: demo ? (demo.loading ? "loading" : demo.failed ? "failed" : "ok") : "loading",
  }));
  const [moreBusy, setMoreBusy] = useState(false);
  const applyFirst = useCallback((answer: Answer<OwnPage>) => {
    if (!answer.data) { setOwn(current => ({ ...current, status: "failed" })); return; }
    const page = answer.data;
    setOwn(current => ({ items: page.items, next: page.next, total: page.total, counts: page.counts ?? current.counts, status: page.migrated ? "ok" : "waiting" }));
  }, []);
  const loadFirst = useCallback(() => {
    if (isDemo) return;
    void portalJson<OwnPage>(photographerPortalApi.photos(link, {})).then(applyFirst);
  }, [isDemo, link, applyFirst]);
  useEffect(() => { loadFirst(); }, [loadFirst]);
  // A photo kept: the grid and the counts catch up (once for a burst).
  useEffect(() => {
    if (!uploader) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = uploader.onKept(() => { if (timer) clearTimeout(timer); timer = setTimeout(() => loadFirst(), 1500); });
    return () => { off(); if (timer) clearTimeout(timer); };
  }, [uploader, loadFirst]);
  async function loadMore() {
    if (!own.next || moreBusy || isDemo) return;
    setMoreBusy(true);
    const answer = await portalJson<OwnPage>(photographerPortalApi.photos(link, { before: own.next }));
    setMoreBusy(false);
    if (!answer.data) { toast.show({ text: t("fotografer.own.loadFailed"), tone: "error" }); return; }
    const page = answer.data;
    setOwn(current => ({ ...current, items: [...current.items, ...page.items.filter(item => !current.items.some(other => other.id === item.id))], next: page.next }));
  }

  /* Delete one of my own. */
  const [open, setOpen] = useState<PhotographerPhotoItem | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function removeOpen() {
    if (!open) return;
    setBusy(true);
    const answer = isDemo ? { status: 200 } : await portalJson(photographerPortalApi.photo(link, open.id), { method: "DELETE" });
    setBusy(false);
    if (answer.status !== 200 && answer.status !== 404) { toast.show({ text: t("fotografer.own.deleteFailed"), tone: "error" }); return; }
    setOwn(current => ({ ...current, items: current.items.filter(item => item.id !== open.id), total: current.total === null ? null : Math.max(0, current.total - 1) }));
    setConfirm(false); setOpen(null);
    toast.show({ text: t("fotografer.own.deleted"), tone: "success" });
    loadFirst();
  }

  /* Adding files. */
  async function take(list: File[]) {
    if (!list.length) return;
    const photos = list.filter(isPhotoFile);
    if (!photos.length) { toast.show({ text: t("fotografer.pick.none"), tone: "error" }); return; }
    if (!uploader) return;
    const result = await uploader.add(photos, AUTO_ALBUM, PHOTOS_PER_UPLOAD);
    setLeft(result.left);
    // The queue itself says what stayed out, for as long as it matters.
    if (result.left) return;
    const text = result.skipped || result.duplicates
      ? t("fotografer.pick.added", { added: result.added, skipped: result.skipped + result.duplicates })
      : t("fotografer.pick.addedAll", { added: result.added });
    toast.show({ text, tone: "info" });
  }
  const pickFrom = (input: HTMLInputElement | null) => async () => { const list = Array.from(input?.files ?? []); if (input) input.value = ""; await take(list); };

  // The whole page takes a drop: beside the box the browser would open the photo and leave the page.
  const ready = state.storageReady && !snapshot.invalid;
  const onDrop = useEffectEvent(async (data: DataTransfer) => { setOver(false); if (ready) await take(await filesOfDrop(data)); });
  const onOver = useEffectEvent(() => setOver(ready));
  useEffect(() => {
    const holdsFiles = (event: DragEvent) => !!event.dataTransfer && Array.from(event.dataTransfer.types).includes("Files");
    const over = (event: DragEvent) => { if (holdsFiles(event)) { event.preventDefault(); onOver(); } };
    const drop = (event: DragEvent) => { if (holdsFiles(event)) { event.preventDefault(); void onDrop(event.dataTransfer!); } };
    const leave = (event: DragEvent) => { if (!event.relatedTarget) setOver(false); };
    window.addEventListener("dragover", over); window.addEventListener("drop", drop); window.addEventListener("dragleave", leave);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); window.removeEventListener("dragleave", leave); };
  }, []);

  // Leaving while photos are still going out would lose them: say so.
  const active = snapshot.active;
  useEffect(() => {
    if (!active || isDemo) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active, isDemo]);

  const counts = snapshot.counts;
  const total = snapshot.items.length;
  const finished = counts.selesai + counts.dilewati;
  const shown = useMemo(() => {
    const order: Partial<Record<UploadItem["state"], number>> = { gagal: 0, mengirim: 1, disiapkan: 2 };
    return snapshot.items.filter(needsEyes).sort((a, b) => order[a.state]! - order[b.state]!).slice(0, QUEUE_SHOWN);
  }, [snapshot.items]);
  const hidden = snapshot.items.filter(needsEyes).length - shown.length;
  const expires = state.expiresAt ? shortDate(lang, new Date(new Date(state.expiresAt).getTime() + 7 * 3_600_000).toISOString().slice(0, 10)) : null;
  const ownTotal = own.total ?? own.counts.reduce((sum, row) => sum + row.photos, 0);

  return <main className={css.page} data-testid="portal">
    <header className={css.head}>
      <div className={css.headText}>
        <h1 className={css.title}>{t("fotografer.title")}</h1>
        <p className={css.label}>{[state.photographer.name, state.photographer.label].filter(Boolean).join(" · ")}</p>
        <p className={css.lead}>{t("fotografer.lead")}</p>
      </div>
    </header>

    {!state.storageReady && <Banner tone="warning" title={t("fotografer.storageOff.title")}>{t("fotografer.storageOff.body")}</Banner>}
    {snapshot.invalid && <Banner tone="error" title={t("fotografer.invalidNow.title")}>{t("fotografer.invalidNow.body")}</Banner>}

    <div className={css.side}>
    <section className={css.drop} aria-label={t("fotografer.upload.heading")} data-over={over ? "true" : "false"}>
      <p className={css.dragNote}>{t("fotografer.drop.title")}</p>
      <Button block icon={ImagePlus} disabled={!ready} onClick={() => files.current?.click()}>{t("fotografer.pick.photos")}</Button>
      <p className={css.dropNote}>{t("fotografer.drop.size", { n: PHOTOS_PER_UPLOAD, mb: MAX_SOURCE_BYTES / 1024 / 1024 })}</p>
      <input ref={files} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" multiple hidden onChange={() => void pickFrom(files.current)()} data-testid="pick-files" />
    </section>

    {total > 0 && <section className={css.card} aria-labelledby="fg-queue" aria-live="polite">
      <div className={css.row}>
        <h2 id="fg-queue" className={css.h2}>{counts.gagal && !snapshot.active ? t("fotografer.q.headingFailed") : snapshot.active ? t("fotografer.q.heading") : t("fotografer.q.headingDone")}</h2>
        {snapshot.active > 0 && <Pill tone="active" dot pulse>{t("fotografer.q.going", { n: snapshot.active })}</Pill>}
      </div>
      <ProgressBar value={finished} max={Math.max(1, total)} label={t("fotografer.q.progress")} valueText={t("fotografer.q.of", { done: finished, total })} thin />
      <p className={css.fine}>{t("fotografer.q.summary", { done: counts.selesai, skipped: counts.dilewati, failed: counts.gagal, left: snapshot.active })}</p>
      {left > 0 && <Banner tone="warning" title={t("fotografer.left.title", { n: left })}>{t("fotografer.left.body", { max: PHOTOS_PER_UPLOAD })}</Banner>}
      {(counts.gagal > 0 || (finished > 0 && !snapshot.active)) && <div className={css.qbuttons}>
        {counts.gagal > 0 && <Button variant="tonal" size="m" icon={RotateCcw} onClick={() => uploader?.retry()}>{t("fotografer.q.retryAll", { n: counts.gagal })}</Button>}
        {finished > 0 && !snapshot.active && <Button variant="text" size="m" onClick={() => uploader?.clearFinished()}>{t("fotografer.q.clear")}</Button>}
      </div>}
      {shown.length > 0 && <ul className={css.queue} aria-label={t("fotografer.q.list")}>
        {shown.map(item => <QueueRow key={item.id} item={item} onRetry={() => uploader?.retry(item.id)} onRemove={() => uploader?.remove(item.id)} />)}
      </ul>}
      {hidden > 0 && <p className={css.fine}>{t("fotografer.q.more", { n: hidden })}</p>}
    </section>}
    </div>

    <section className={`${css.card} ${css.own}`} aria-labelledby="fg-own">
      <div className={css.row}>
        <h2 id="fg-own" className={css.h2}>{t("fotografer.own.heading")}</h2>
        {own.status === "ok" && <span className={css.count}>{t("fotografer.own.count", { n: ownTotal })}</span>}
      </div>
      {own.status === "loading" && <ul className={css.photos} aria-hidden>{Array.from({ length: 12 }, (_, index) => <li key={index}><Skeleton shape="block" className={css.tileSkeleton} /></li>)}</ul>}
      {own.status === "failed" && <Banner tone="offline" title={t("fotografer.own.failedTitle")} action={{ label: t("shell.retry"), onClick: () => { setOwn(current => ({ ...current, status: "loading" })); loadFirst(); } }}>{t("fotografer.own.failedBody")}</Banner>}
      {own.status === "waiting" && <EmptyState icon={AlertTriangle} title={t("peserta.waiting.title")} size="s">{t("fotografer.own.waiting")}</EmptyState>}
      {own.status === "ok" && !own.items.length && <EmptyState icon={ImagePlus} title={t("fotografer.own.emptyTitle")} size="s">{t("fotografer.own.emptyBody")}</EmptyState>}
      {own.status === "ok" && byDay(own.items).map(group => <div key={group.day} className={css.day}>
        <h3 className={css.h3}>{shortDate(lang, group.day)}</h3>
        <ul className={css.photos} aria-label={t("fotografer.own.list", { date: shortDate(lang, group.day) })}>
          {group.items.map(photo => <li key={photo.id}>
            <button type="button" className={css.tile} onClick={() => setOpen(photo)} aria-label={t("fotografer.own.open", { date: shortDate(lang, group.day), time: clockOf(photo.takenAt, lang) })}>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
              {photo.urls.tile && <img src={photo.urls.tile} alt="" loading="lazy" decoding="async" />}
            </button>
          </li>)}
        </ul>
      </div>)}
      {own.status === "ok" && own.next && <div className={css.more}><Button variant="text" loading={moreBusy} loadingLabel={t("fotografer.own.loading")} onClick={() => void loadMore()}>{t("fotografer.own.more")}</Button></div>}
    </section>

    <Sheet open={!!open && !confirm} onClose={() => setOpen(null)} title={open ? shortDate(lang, wibDate(open.takenAt)) : ""} subtitle={open ? clockOf(open.takenAt, lang) : undefined}>
      {open && <div className={css.preview}>
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage address */}
        <img className={css.previewImg} src={open.urls.medium ?? open.urls.tile ?? ""} alt={t("fotografer.own.previewAlt")} />
        <p className={css.fine}>{t("fotografer.own.previewNote", { w: open.width, h: open.height })}</p>
        <Button variant="secondary" icon={Trash2} block onClick={() => setConfirm(true)}>{t("fotografer.own.delete")}</Button>
      </div>}
    </Sheet>
    <ConfirmDialog open={confirm} onCancel={() => setConfirm(false)} onConfirm={() => void removeOpen()} tone="danger" icon={<Trash2 />} title={t("fotografer.own.deleteTitle")}
      body={t("fotografer.own.deleteBody")} confirmLabel={t("fotografer.own.delete")} busy={busy} busyLabel={t("fotografer.own.deleting")} />
    <p className={css.foot}>{t("fotografer.foot")}{expires && ` ${t("fotografer.expires", { date: expires })}`}</p>
  </main>;
}

export function Portal(props: PortalProps) {
  return <ToastProvider><PortalBody {...props} /></ToastProvider>;
}
