"use client";

import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, Image as ImageIcon, Maximize2, MessageSquareText, ShieldCheck, Trash2 } from "lucide-react";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import { Banner, Button, Card, PhotoFill, Pill, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { commentLine, hiddenLine, hiddenList, moderationReason, moderationReasonLabels, ownerLine, reviewQueue, type ModerationAction, type QueueItem } from "@/lib/main-wam/panitia/moderation";
import { COMMENT_MODERATION_REASONS, MODERATION_NOTE_MAX, MODERATION_REASONS, type CommentModerationReason, type ModerationReason } from "@/lib/main-wam/panitia/schemas";
import { mainWamPath } from "@/lib/routes";
import type { ModerationData } from "@/lib/server/main-wam/panitia/moderation";
import { errorText, PanitiaError, useLiveRefresh, useOnline, usePanitiaApi, useServerState } from "./api";
import { EmptyBlock } from "./parts";
import css from "./panitia.module.css";

type Tab = "dilaporkan" | "disembunyikan";
type Reason = ModerationReason | CommentModerationReason;
type Why = { reason: Reason | null; note: string };
type Viewing = { src: string | null; title: string; subtitle: string };

const NO_COMMENTS: ModerationData["comments"] = { reported: [], hidden: [] };
const personOf = (item: QueueItem) => (item.kind === "foto" ? item.card.owner : item.card.author);
const nameOf = (item: QueueItem) => (item.kind === "foto" ? `Foto dari ${item.card.owner}` : `Komentar dari ${item.card.author}`);

/**
 * K08 Moderasi, for one hand in the field: photos and comments wait in one queue (Perlu ditinjau), what
 * everyone still sees first. Biarkan tampil is one tap; Sembunyikan asks why, and the reason tapped is
 * the confirmation (audit L8: optional, panitia only). Disembunyikan: Tampilkan lagi, or Hapus after a
 * confirmation. Reporters are never named.
 */
export function Moderation({ comments = NO_COMMENTS, ...props }: Omit<ModerationData, "comments"> & { comments?: ModerationData["comments"]; tab?: Tab }) {
  const api = usePanitiaApi();
  const toast = useToast();
  const online = useOnline();
  const [photos, setPhotos] = useServerState(props.reported);
  const [hiddenPhotos, setHiddenPhotos] = useServerState(props.hidden);
  const [words, setWords] = useServerState(comments.reported);
  const [hiddenWords, setHiddenWords] = useServerState(comments.hidden);
  const [tab, setTab] = useState<Tab>(props.tab ?? "dilaporkan");
  // The decision being asked (the sheet stays mounted with its last item, so focus goes back on close).
  const [asking, setAsking] = useState<"sembunyikan" | "hapus" | null>(null);
  const [subject, setSubject] = useState<QueueItem | null>(null);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [busy, setBusy] = useState<{ id: string; action: ModerationAction; reason: Reason | null } | null>(null);
  const now = useMemo(() => new Date(props.now), [props.now]);
  useLiveRefresh(api.refresh, 30_000, asking !== null || viewing !== null || busy !== null);

  const queue = useMemo(() => reviewQueue(photos, words), [photos, words]);
  const hidden = useMemo(() => hiddenList(hiddenPhotos, hiddenWords), [hiddenPhotos, hiddenWords]);
  const list = tab === "dilaporkan" ? queue : hidden;

  function ask(kind: "sembunyikan" | "hapus", item: QueueItem) { setSubject(item); setNote(""); setWriting(false); setAsking(kind); }
  function switchTab(next: Tab) {
    setTab(next);
    // The address follows (a link from the hub opens the same tab), without a navigation.
    window.history.replaceState(window.history.state, "", mainWamPath.moderation(next));
  }

  /** Moves the item to where the decision puts it; the server's answer replaces this after the refresh. */
  function move(item: QueueItem, action: ModerationAction, why: Why) {
    const id = item.card.id;
    const now = { hiddenAt: new Date().toISOString(), hiddenBy: null, hiddenReason: moderationReason(why.reason, why.note) };
    if (item.kind === "foto") {
      setPhotos(current => current.filter(card => card.id !== id));
      setHiddenPhotos(current => [...(action === "sembunyikan" ? [{ ...item.card, status: "disembunyikan" as const, ...now }] : []), ...current.filter(card => card.id !== id)]);
    } else {
      setWords(current => current.filter(card => card.id !== id));
      setHiddenWords(current => [...(action === "sembunyikan" ? [{ ...item.card, status: "disembunyikan" as const, ...now }] : []), ...current.filter(card => card.id !== id)]);
    }
  }

  async function decide(item: QueueItem, action: ModerationAction, reason: Reason | null = null) {
    if (busy) return;
    const why = { reason, note: note.trim() };
    setBusy({ id: item.card.id, action, reason });
    try {
      const given = action === "tampilkan" ? {} : { reason, note: why.note };
      if (item.kind === "foto") await api.moderate(item.card.id, { action, from: item.card.status, ...given } as Parameters<typeof api.moderate>[1]);
      else await api.moderateComment(item.card.id, { action, from: item.card.status, ...given } as Parameters<typeof api.moderateComment>[1]);
      move(item, action, why);
      const thing = item.kind === "foto" ? "Foto" : "Komentar";
      if (action !== "tampilkan") toast.show({ text: `${thing} ${action === "hapus" ? "dihapus" : "disembunyikan"}`, tone: "success" });
      else if (tab === "disembunyikan") toast.show({ text: `${thing} tampil lagi`, tone: "success" });
      // One tap leaves it up, so a slip has a way back: hiding it after all.
      else {
        const shown = { ...item, card: { ...item.card, status: "tampil" } } as QueueItem;
        toast.show({ text: `${thing} ${item.card.status === "tampil" ? "tetap tampil" : "tampil lagi"}`, tone: "success", action: { label: "Sembunyikan", onAction: () => ask("sembunyikan", shown) } });
      }
      api.refresh();
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
      if (error instanceof PanitiaError && (error.status === 409 || error.status === 404)) api.refresh();
    } finally { setBusy(null); setAsking(null); }
  }

  const view = (item: QueueItem) => setViewing(item.kind === "foto"
    ? { src: item.card.large, title: nameOf(item), subtitle: ownerLine(item.card, now) }
    : { src: item.card.large, title: `Postingan ${item.card.postOwner}`, subtitle: `Tempat ${item.card.author} berkomentar` });
  const reasons: readonly Reason[] = subject?.kind === "komentar" ? COMMENT_MODERATION_REASONS : MODERATION_REASONS;
  const thing = subject?.kind === "komentar" ? "komentar" : "foto";
  const hiding = (reason: Reason | null) => busy?.action === "sembunyikan" && busy.reason === reason;

  return <ScreenContent>
    {!online && <Banner tone="offline" title="Tidak ada koneksi">Daftar mungkin belum yang terbaru.</Banner>}
    {!props.migrated && <Banner tone="info" title="Menunggu pembaruan sistem">Moderasi aktif setelah pembaruan sistem dijalankan.</Banner>}
    <Segmented<Tab> label="Tampilkan" value={tab} onChange={switchTab}
      options={[{ value: "dilaporkan", label: `Perlu ditinjau (${queue.length})` }, { value: "disembunyikan", label: `Disembunyikan (${hidden.length})` }]} />
    {list.length === 0
      ? tab === "dilaporkan"
        ? <EmptyBlock icon={<ShieldCheck />} tone="success" title="Semua laporan sudah ditinjau."><p className={css.emptyText}>Foto dan komentar yang dilaporkan peserta muncul di sini.</p></EmptyBlock>
        : <EmptyBlock icon={<EyeOff />} title="Tidak ada yang disembunyikan." />
      : <Stack>
        {list.map(item => <ReportCard key={`${item.kind}-${item.card.id}`} item={item} now={now} busy={busy?.id === item.card.id && asking === null ? busy.action : null} disabled={busy !== null && busy.id !== item.card.id}
          onView={() => view(item)} onHide={() => ask("sembunyikan", item)} onShow={() => decide(item, "tampilkan")} onDelete={() => ask("hapus", item)} />)}
      </Stack>}

    <Sheet open={asking === "sembunyikan" && subject !== null} onClose={() => setAsking(null)} locked={busy !== null} title={`Sembunyikan ${thing} ini?`}
      subtitle={thing === "foto" ? "Pilih alasannya. Poinnya ikut ditarik. Pengunggah tidak dikirimi notifikasi." : "Pilih alasannya. Komentar langsung hilang dari Momen."}>
      {subject && <div className={css.reasons}>
        {reasons.map(reason => <Button key={reason} block variant="secondary" loading={hiding(reason)} disabled={busy !== null && !hiding(reason)} onClick={() => decide(subject, "sembunyikan", reason)}>{moderationReasonLabels[reason]}</Button>)}
        {writing
          ? <TextField label="Catatan" help="Hanya panitia yang melihat." value={note} maxLength={MODERATION_NOTE_MAX} showCount autoComplete="off" onChange={event => setNote(event.target.value)} />
          : <Button block variant="text" disabled={busy !== null} onClick={() => setWriting(true)}>Tulis catatan</Button>}
        <Button block variant="danger" icon={<EyeOff />} loading={hiding(null)} loadingLabel="Menyembunyikan…" disabled={busy !== null && !hiding(null)} onClick={() => decide(subject, "sembunyikan")}>
          {note.trim() ? "Sembunyikan" : "Sembunyikan tanpa alasan"}
        </Button>
      </div>}
    </Sheet>
    <Sheet open={asking === "hapus" && subject !== null} onClose={() => setAsking(null)} locked={busy !== null} title={`Hapus ${thing} ini?`}
      subtitle={thing === "foto" ? "Foto hilang untuk semua dan tidak bisa dikembalikan. Pengunggah tidak dikirimi notifikasi." : "Komentar tidak bisa ditampilkan lagi."}
      footer={<>
        <Button block variant="danger" icon={<Trash2 />} loading={busy !== null} loadingLabel="Menghapus…" onClick={() => subject && decide(subject, "hapus")}>{`Hapus ${thing}`}</Button>
        <Button block variant="text" onClick={() => setAsking(null)} disabled={busy !== null}>Batal</Button>
      </>}>
      {subject && <p className={css.reportReason}>{subject.kind === "komentar" ? `“${subject.card.body}”` : `Dari ${personOf(subject)}.`}</p>}
    </Sheet>
    <Sheet open={viewing !== null} onClose={() => setViewing(null)} title={viewing?.title ?? "Foto"} subtitle={viewing?.subtitle}>
      {viewing?.src
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage address, shown as it is
        ? <img className={css.viewer} src={viewing.src} alt={viewing.title} />
        : <EmptyBlock icon={<ImageIcon />} title="Foto belum dapat ditampilkan." level={3} />}
    </Sheet>
  </ScreenContent>;
}

/** One reported or hidden photo or comment: what it is, why it was reported, and the two decisions. */
export function ReportCard({ item, now, busy, disabled, onView, onHide, onShow, onDelete }: {
  item: QueueItem; now: Date; busy?: ModerationAction | null; disabled?: boolean;
  onView: () => void; onHide: () => void; onShow: () => void; onDelete: () => void;
}) {
  const { card } = item;
  const isHidden = card.status === "disembunyikan";
  const visible = card.status === "tampil";
  return <Card as="article" flush aria-label={nameOf(item)}>
    {item.kind === "foto" && <button type="button" className={css.reportPhoto} onClick={onView} aria-label={`Lihat foto dari ${item.card.owner}`}>
      {card.thumb
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage address, shown whole
        ? <img src={card.thumb} alt="" loading="lazy" decoding="async" />
        : <><PhotoFill photo={null} tone={4} /><ImageIcon className={css.thumbIcon} aria-hidden /></>}
      <Maximize2 className={css.reportZoom} aria-hidden />
    </button>}
    <div className={css.reportBody}>
      <div className={css.reportHead}>
        <span className={css.reportWho}>{item.kind === "foto" ? ownerLine(item.card, now) : commentLine(item.card, now)}</span>
        {!isHidden && <Pill tone={visible ? "warning" : "neutral"} icon={visible ? <Eye /> : <EyeOff />}>{visible ? "Masih tampil" : "Tersembunyi otomatis"}</Pill>}
      </div>
      {item.kind === "komentar" && <>
        <p className={css.reportWords}>{item.card.body}</p>
        <button type="button" className={css.reportPost} onClick={onView}>
          <span className={css.reportPostThumb}><PhotoFill photo={card.thumb ? { src: card.thumb, alt: "" } : null} tone={4} /></span>
          <span>{`Di postingan ${item.card.postOwner}`}</span>
        </button>
      </>}
      {item.kind === "foto" && item.card.caption && <p className={css.reportCaption}><MessageSquareText aria-hidden />{item.card.caption}</p>}
      <div className={css.reportWhy}>
        <span className={css.reportStrong}>{`${card.reports} laporan`}</span>
        {card.reasons.map(reason => <span key={reason} className={css.reportReason}>{reason}</span>)}
        {card.notes.map(note => <p key={note} className={css.reportNote}>&ldquo;{note}&rdquo;</p>)}
      </div>
      {isHidden && card.hiddenAt && <span className={css.reportReason}>{hiddenLine(card, now)}</span>}
      <div className={css.actions}>
        {isHidden
          ? <>
            <Button variant="danger-outline" icon={<Trash2 />} disabled={disabled || !!busy} onClick={onDelete}>Hapus</Button>
            <Button variant="secondary" icon={<Eye />} loading={busy === "tampilkan"} disabled={disabled} onClick={onShow}>Tampilkan lagi</Button>
          </>
          : <>
            <Button variant="secondary" icon={visible ? <Check /> : <Eye />} loading={busy === "tampilkan"} disabled={disabled} onClick={onShow}>{visible ? "Biarkan tampil" : "Tampilkan lagi"}</Button>
            <Button variant="danger" icon={<EyeOff />} disabled={disabled || !!busy} onClick={onHide}>Sembunyikan</Button>
          </>}
      </div>
    </div>
  </Card>;
}
