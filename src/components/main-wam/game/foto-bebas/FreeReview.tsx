"use client";

import { useEffect, useState } from "react";
import { ReasonSheet, ReviewCard } from "@/components/main-wam/panitia/ReviewCard";
import cards from "@/components/main-wam/panitia/review.module.css";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { useToast } from "@/components/main-wam/ui";
import { FREE_POINTS, FREE_REJECT_REASONS, type FreeQueue, type FreeQueueItem, type FreeReviewInput } from "@/lib/main-wam/foto-bebas";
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

  async function decide(input: FreeReviewInput) {
    if (!venue) return;
    setBusy(`${input.id}:${input.note ?? input.status}`);
    try {
      const { data, message } = await mwRequest<FreeQueue | null>(mainWamApi.freeReview(venue), { method: "POST", json: input });
      if (data) setQueue(data);
      toast.show({ text: message, tone: input.status === "sah" ? "success" : "info" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      await mwRequest<FreeQueue | null>(mainWamApi.freeReview(venue)).then(({ data }) => { if (data) setQueue(data); }).catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }
  return { items: queue?.items ?? [], busy, decide };
}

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
