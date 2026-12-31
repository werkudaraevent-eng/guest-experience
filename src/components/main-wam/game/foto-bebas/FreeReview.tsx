"use client";

import { useEffect, useRef, useState } from "react";
import { ApprovedCard, ReasonSheet, ReviewCard, UNDO_ASK } from "@/components/main-wam/panitia/ReviewCard";
import cards from "@/components/main-wam/panitia/review.module.css";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ConfirmDialog, useToast } from "@/components/main-wam/ui";
import { FREE_POINTS, FREE_REJECT_REASONS, type FreeQueue, type FreeQueueItem, type FreeReviewInput, type FreeVenue } from "@/lib/main-wam/foto-bebas";
import { clock } from "@/lib/main-wam/panitia/format";
import { mainWamApi } from "@/lib/routes";

/** The waiting photos of rides outside the app's list, read again every 20 seconds as the rest of the queue. Null: not there yet. */
export function useFreeQueue(initial: FreeQueue | null) {
  const [queue, setQueue] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const venue = queue?.venue;
  useEffect(() => {
    if (!venue || busy) return;
    let stale = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<FreeQueue | null>(mainWamApi.freeReview(venue)).then(({ data }) => { if (!stale && data) setQueue(data); }).catch(() => undefined);
    }, 20_000);
    return () => { stale = true; window.clearInterval(timer); };
  }, [venue, busy]);

  /** True: saved. */
  async function decide(input: FreeReviewInput): Promise<boolean> {
    if (!venue) return false;
    setBusy(`${input.id}:${input.note ?? input.status}`);
    try {
      const { data, message } = await mwRequest<FreeQueue | null>(mainWamApi.freeReview(venue), { method: "POST", json: input });
      if (data) setQueue(data);
      toast.show({ text: message, tone: input.status === "sah" ? "success" : "info" });
      return true;
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      await mwRequest<FreeQueue | null>(mainWamApi.freeReview(venue)).then(({ data }) => { if (data) setQueue(data); }).catch(() => undefined);
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { venue, items: queue?.items ?? [], busy, decide };
}

/** Approved photos, read when the panitia opens that list. Null: on its way; an error can be tried again. */
export function useApproved<T extends { id: string }>(url: string | null, pick: (data: unknown) => T[]) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const read = useRef(pick);
  useEffect(() => {
    if (!url) return;
    let stale = false;
    mwRequest<unknown>(url).then(({ data }) => { if (!stale) { setItems(read.current(data)); setError(null); } }, failure => { if (!stale) setError(failText(failure)); });
    return () => { stale = true; };
  }, [url, round]);
  return { items: url ? items : [], error, retry: () => { setError(null); setRound(n => n + 1); }, drop: (id: string) => setItems(prev => prev?.filter(item => item.id !== id) ?? null) };
}
const freeItems = (data: unknown) => (data as FreeQueue | null)?.items ?? [];
export const useApprovedFree = (venue: FreeVenue | undefined, open: boolean) => useApproved<FreeQueueItem>(venue && open ? `${mainWamApi.freeReview(venue)}?status=sah` : null, freeItems);

/** Their approved photos, each with Batalkan persetujuan. */
export function FreeApprovedCards({ busy, decide, approved }: ReturnType<typeof useFreeQueue> & { approved: ReturnType<typeof useApprovedFree> }) {
  const [undoing, setUndoing] = useState<FreeQueueItem | null>(null);
  return <>
    {approved.items?.map(item => <ApprovedCard key={item.id} photo={item.photoUrl} alt={`Foto ${item.sender} di ${item.name}`} title={item.name} team={item.groupLabel}
      busy={!!busy} undoing={busy === `${item.id}:ditinjau`} onUndo={() => setUndoing(item)}>
      <p className={cards.line}>Wahana di luar daftar, +{FREE_POINTS} poin</p>
      <p className={cards.line}>{item.sender}, jam {clock(item.at)}</p>
    </ApprovedCard>)}
    <ConfirmDialog open={!!undoing} {...UNDO_ASK} body={undoBody(undoing?.name, undoing?.groupLabel)} onCancel={() => setUndoing(null)}
      onConfirm={() => { if (undoing) { const { id } = undoing; setUndoing(null); void decide({ id, status: "ditinjau" }).then(done => { if (done) approved.drop(id); else approved.retry(); }); } }} />
  </>;
}
export const undoBody = (ride = "", team = "") => `Foto ${ride} milik ${team} tidak dihitung lagi dan kembali ke Perlu dicek. Tolak di sana kalau tidak boleh dipakai.`;

/** Their cards, under the ones of the app's own list. */
export function FreeReviewCards({ items, busy, decide }: ReturnType<typeof useFreeQueue>) {
  const [rejecting, setRejecting] = useState<FreeQueueItem | null>(null);
  const sending = rejecting && busy?.startsWith(`${rejecting.id}:`) ? busy.slice(rejecting.id.length + 1) : null;
  return <>
    {items.map(item => <ReviewCard key={item.id} photo={item.photoUrl} alt={`Foto ${item.sender} di ${item.name}`} title={item.name} team={item.groupLabel}
      busy={!!busy} approving={busy === `${item.id}:sah`} onApprove={() => void decide({ id: item.id, status: "sah" })} onReject={() => setRejecting(item)}>
      <p className={cards.line}>Wahana di luar daftar, +{FREE_POINTS} poin</p>
      <p className={cards.line}>{item.sender}, jam {clock(item.at)}</p>
    </ReviewCard>)}
    <ReasonSheet open={!!rejecting} subject={rejecting ? `${rejecting.groupLabel}, ${rejecting.name}` : undefined} reasons={FREE_REJECT_REASONS} busy={!!busy} sending={sending} onClose={() => setRejecting(null)}
      onPick={reason => { if (rejecting) void decide({ id: rejecting.id, status: "ditolak", note: reason }).finally(() => setRejecting(null)); }} />
  </>;
}
