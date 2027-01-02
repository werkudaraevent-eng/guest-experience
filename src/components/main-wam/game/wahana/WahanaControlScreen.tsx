"use client";

import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { ApprovedCard, ReasonSheet, ReviewCard, UNDO_ASK } from "@/components/main-wam/panitia/ReviewCard";
import cards from "@/components/main-wam/panitia/review.module.css";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, ConfirmDialog, EmptyState, List, Segmented, Skeleton, SwitchRow, useToast } from "@/components/main-wam/ui";
import { clock } from "@/lib/main-wam/panitia/format";
import { WAHANA_REJECT_REASONS, type WahanaControlInput, type WahanaControlView, type WahanaQueueItem } from "@/lib/main-wam/wahana";
import { mainWamApi } from "@/lib/routes";
import { FreeApprovedCards, FreeReviewCards, undoBody, useApproved, useApprovedFree, useFreeQueue } from "../foto-bebas/FreeReview";
import type { FreeQueue } from "@/lib/main-wam/foto-bebas";
import css from "../game.module.css";

type Tab = "foto" | "disetujui" | "wahana";
type Ride = WahanaControlView["rides"][number];

const rows = (data: unknown) => (Array.isArray(data) ? data as WahanaQueueItem[] : []);

/** Kendali Jatim Park Time Bank Race: foto yang perlu dicek, yang sudah disetujui untuk dibatalkan bila keliru, dan wahana mana yang bisa dipilih peserta. */
export function WahanaControlScreen({ initial, free: initialFree = null }: { initial: WahanaControlView; free?: FreeQueue | null }) {
  const free = useFreeQueue(initialFree);
  const [view, setView] = useState(initial);
  const [tab, setTab] = useState<Tab>("foto");
  const approved = useApproved<WahanaQueueItem>(tab === "disetujui" && !view.sample ? `${mainWamApi.wahanaControl}?status=sah` : null, rows);
  const freeApproved = useApprovedFree(free.venue, tab === "disetujui");
  const [undoing, setUndoing] = useState<WahanaQueueItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<WahanaQueueItem | null>(null);
  const [closing, setClosing] = useState<Ride | null>(null);
  const toast = useToast();

  // A live queue: read again every 20 seconds while the screen is in front and nothing is being decided.
  useEffect(() => {
    if (view.sample || busy) return;
    let stale = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<WahanaControlView>(mainWamApi.wahanaControl).then(({ data }) => { if (!stale) setView(data); }).catch(() => undefined);
    }, 20_000);
    return () => { stale = true; window.clearInterval(timer); };
  }, [view.sample, busy]);

  /** True: saved. */
  async function send(input: WahanaControlInput, key: string): Promise<boolean> {
    setBusy(key);
    try {
      const { data, message } = await mwRequest<WahanaControlView>(mainWamApi.wahanaControl, { method: "POST", json: input });
      setView(data);
      toast.show({ text: message, tone: input.action === "tinjau" && input.status === "sah" ? "success" : "info" });
      return true;
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      await mwRequest<WahanaControlView>(mainWamApi.wahanaControl).then(({ data }) => setView(data)).catch(() => undefined);
      return false;
    } finally {
      setRejecting(null);
      setBusy(null);
    }
  }

  function toggle(ride: Ride, active: boolean) {
    setClosing(null);
    if (view.sample) {
      setView(prev => ({ ...prev, rides: prev.rides.map(r => r.id === ride.id ? { ...r, active } : r) }));
      toast.show({ text: active ? "Wahana dibuka." : "Wahana ditutup.", tone: "info" });
      return;
    }
    void send({ action: "aktif", rideId: ride.id, active }, `ride-${ride.id}`);
  }

  const sending = rejecting && busy?.startsWith(`tolak-${rejecting.id}:`) ? busy.slice(`tolak-${rejecting.id}:`.length) : null;
  return <>
    <ScreenContent>
      {view.sample && <Banner tone="warning">Mode demo, data contoh. Perubahan tidak disimpan.</Banner>}
      <Segmented<Tab> label="Jatim Park Time Bank Race" value={tab} onChange={setTab}
        options={[{ value: "foto", label: `Perlu dicek (${view.queue.length + free.items.length})` }, { value: "disetujui", label: "Disetujui" }, { value: "wahana", label: "Wahana" }]} />

      {tab === "foto" ? <div className={cards.list}>
        {!view.queue.length && !free.items.length && <section className={css.card}><EmptyState icon={CircleCheck} size="s" headingLevel={3} title="Tidak ada foto yang menunggu">Foto baru muncul di sini sendiri.</EmptyState></section>}
        {view.queue.map(item => <ReviewCard key={item.id} photo={item.photoUrl} alt={`Foto ${item.riderName} di ${item.rideName}`} title={item.rideName} team={item.groupLabel}
          busy={!!busy} approving={busy === `sah-${item.id}`} onReject={() => setRejecting(item)}
          onApprove={() => void send({ action: "tinjau", submissionId: item.id, status: "sah" }, `sah-${item.id}`)}>
          <PhotoLine item={item} />
          {item.note && <p className={cards.line}>Catatan pemeriksa otomatis: {item.note}</p>}
        </ReviewCard>)}
        <FreeReviewCards {...free} />
      </div> : tab === "disetujui" ? <div className={cards.list}>
        {(approved.error || freeApproved.error) && <Banner tone="error" action={{ label: "Coba lagi", onClick: () => { approved.retry(); freeApproved.retry(); } }}>{approved.error ?? freeApproved.error}</Banner>}
        {!approved.items && !approved.error && <Skeleton height={320} />}
        {approved.items?.length === 0 && freeApproved.items?.length === 0 && <section className={css.card}><EmptyState icon={CircleCheck} size="s" headingLevel={3} title="Belum ada foto yang disetujui" /></section>}
        <FreeApprovedCards {...free} approved={freeApproved} />
        {approved.items?.map(item => <ApprovedCard key={item.id} photo={item.photoUrl} alt={`Foto ${item.riderName} di ${item.rideName}`} title={item.rideName} team={item.groupLabel}
          busy={!!busy} undoing={busy === `batal-${item.id}`} onUndo={() => setUndoing(item)}>
          <PhotoLine item={item} />
        </ApprovedCard>)}
      </div> : <>
        <p className={css.body}>Tutup wahana yang antre panjang atau sedang berhenti. Peserta tidak bisa memilihnya sampai dibuka lagi.</p>
        {view.rides.length ? <List>
          {view.rides.map(ride => <SwitchRow key={ride.id} inList title={ride.name} sub={`${ride.active ? "Bisa dipilih peserta" : "Ditutup"}${ride.reserve ? ", cadangan" : ""}`} checked={ride.active} disabled={!!busy}
            onChange={next => (next ? toggle(ride, true) : setClosing(ride))} />)}
        </List> : <p className={css.body}>Daftar wahana belum disiapkan. Tambahkan di Admin WAM 2026, Game dan WLM.</p>}
      </>}
    </ScreenContent>
    <ReasonSheet open={!!rejecting} subject={rejecting ? `${rejecting.groupLabel}, ${rejecting.rideName}` : undefined} reasons={WAHANA_REJECT_REASONS} busy={!!busy} sending={sending} onClose={() => setRejecting(null)}
      onPick={reason => { if (rejecting) void send({ action: "tinjau", submissionId: rejecting.id, status: "ditolak", note: reason }, `tolak-${rejecting.id}:${reason}`); }} />
    <ConfirmDialog open={!!undoing} {...UNDO_ASK} body={undoBody(undoing?.rideName, undoing?.groupLabel)} onCancel={() => setUndoing(null)}
      onConfirm={() => { if (undoing) { const { id } = undoing; setUndoing(null); void send({ action: "batal", submissionId: id }, `batal-${id}`).then(done => { if (done) approved.drop(id); else approved.retry(); }); } }} />
    <ConfirmDialog open={!!closing} title={`Tutup ${closing?.name ?? ""}?`} body="Peserta tidak bisa memilih wahana ini sampai kamu membukanya lagi." confirmLabel="Tutup wahana"
      onCancel={() => setClosing(null)} onConfirm={() => { if (closing) toggle(closing, false); }} />
  </>;
}

function PhotoLine({ item }: { item: WahanaQueueItem }) {
  return <p className={cards.line}>{[item.riderName, item.photographerName && item.photographerName !== item.riderName ? `difoto ${item.photographerName}` : "", `jam ${clock(item.at)}`].filter(Boolean).join(", ")}</p>;
}
