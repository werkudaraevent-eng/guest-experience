"use client";

import { useEffect, useState } from "react";
import { CircleCheck, RotateCcw } from "lucide-react";
import { ReasonSheet, ReviewCard, ReviewPhoto } from "@/components/main-wam/panitia/ReviewCard";
import cards from "@/components/main-wam/panitia/review.module.css";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, EmptyState, Segmented, useToast } from "@/components/main-wam/ui";
import { bingoTimeLeft, type BingoHours, type BingoReview, type BingoReviewItem } from "@/lib/main-wam/bingo";
import { clock, dayClock } from "@/lib/main-wam/panitia/format";
import { mainWamApi } from "@/lib/routes";
import { FreeReviewCards, useFreeQueue } from "../foto-bebas/FreeReview";
import type { FreeQueue } from "@/lib/main-wam/foto-bebas";
import css from "../game.module.css";

type Action = "sah" | "ulangi" | "batal";
type Tab = "cek" | "disetujui";

function timeText(hours: BingoHours, now: number): string {
  const left = bingoTimeLeft(hours, now);
  if (left.kind === "belum") return `Mulai sendiri ${dayClock(hours.startsAt, new Date(now))}`;
  return left.kind === "jalan" ? `Berjalan sampai jam ${clock(hours.endsAt)}, sisa ${left.minutes} menit` : "Waktu bermain sudah habis";
}

/** Kendali BNS DOSE Experience: foto yang perlu dicek satu per satu, dan yang sudah disetujui untuk dibatalkan bila keliru. Layar TV dibuka dari ikon di kanan atas. */
export function BingoControlScreen({ initial, free: initialFree = null }: { initial: BingoReview; free?: FreeQueue | null }) {
  const free = useFreeQueue(initialFree);
  const [tab, setTab] = useState<Tab>("cek");
  const [review, setReview] = useState<BingoReview>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<BingoReviewItem | null>(null);
  const [undoing, setUndoing] = useState<BingoReviewItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();
  const demo = review.mode === "demo";
  const waiting = review.items.filter(item => item.status === "tinjau");
  const approved = review.items.filter(item => item.status === "sah");

  // A live queue: read again every 20 seconds while the screen is in front.
  useEffect(() => {
    if (review.mode !== "nyata" || busy) return;
    let stale = false;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState !== "visible") return;
      mwRequest<BingoReview>(mainWamApi.bingoReview).then(({ data }) => { if (!stale) setReview(data); }).catch(() => undefined);
    }, 20_000);
    return () => { stale = true; window.clearInterval(timer); };
  }, [review.mode, busy]);

  function applyLocal(id: string, status: BingoReviewItem["status"] | null) {
    setReview(prev => {
      const before = prev.items.find(i => i.id === id);
      const sahDelta = before ? (status === "sah" && before.status !== "sah" ? 1 : before.status === "sah" && status !== "sah" ? -1 : 0) : 0;
      return { ...prev, sahCells: Math.max(0, prev.sahCells + sahDelta), items: status ? prev.items.map(i => i.id === id ? { ...i, status } : i) : prev.items.filter(i => i.id !== id) };
    });
  }

  async function decide(item: BingoReviewItem, action: Action, reason?: string) {
    const msg = action === "sah" ? "Foto disetujui" : action === "ulangi" ? "Foto ditolak, kelompok diminta kirim ulang" : "Persetujuan dibatalkan";
    const next = action === "sah" ? "sah" : action === "batal" ? "tinjau" : null;
    setUndoing(null);
    setBusy(`${item.id}:${action}${reason ? `:${reason}` : ""}`);
    try {
      if (!demo) await mwRequest(mainWamApi.bingoReviewAction(item.id), { method: "POST", json: reason ? { action, reason } : { action } });
      applyLocal(item.id, next);
      setRejecting(null);
      toast.show({ text: msg, tone: action === "sah" ? "success" : "info" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      setRejecting(null);
      mwRequest<BingoReview>(mainWamApi.bingoReview).then(({ data }) => setReview(data)).catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  const sending = rejecting && busy?.startsWith(`${rejecting.id}:ulangi:`) ? busy.slice(`${rejecting.id}:ulangi:`.length) : null;
  return <>
    <ScreenContent>
      {demo && <Banner tone="warning">Mode demo, data contoh. Keputusan tidak disimpan.</Banner>}
      {review.mode === "menunggu" && <Banner tone="warning">BNS DOSE Experience menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
      <p className={css.body} suppressHydrationWarning>{timeText(review.hours, now)}. {review.sahCells} kotak sudah disetujui.</p>
      <Segmented<Tab> label="Foto BNS DOSE Experience" value={tab} onChange={setTab}
        options={[{ value: "cek", label: `Perlu dicek (${waiting.length + free.items.length})` }, { value: "disetujui", label: `Disetujui (${approved.length})` }]} />

      {tab === "cek" ? <div className={cards.list}>
        {!waiting.length && !free.items.length && <section className={css.card}><EmptyState icon={CircleCheck} size="s" headingLevel={3} title="Tidak ada foto yang menunggu">Foto baru muncul di sini sendiri.</EmptyState></section>}
        {waiting.map(item => <ReviewCard key={item.id} photo={item.photoUrl} alt={`Foto ${item.group} untuk ${item.cell}`} title={item.cell} team={item.group}
          busy={!!busy} approving={busy === `${item.id}:sah`} onApprove={() => void decide(item, "sah")} onReject={() => setRejecting(item)}>
          {item.attempt > 1 && <p className={cards.line}>Kiriman ke-{item.attempt} untuk kotak ini</p>}
          {item.note && <p className={cards.line}>Catatan pemeriksa otomatis: {item.note}</p>}
        </ReviewCard>)}
        <FreeReviewCards {...free} />
      </div> : <div className={cards.list}>
        {!approved.length && <section className={css.card}><EmptyState icon={CircleCheck} size="s" headingLevel={3} title="Belum ada foto yang disetujui" /></section>}
        {approved.map(item => <section key={item.id} className={cards.card} aria-label={`${item.group}, ${item.cell}`}>
          <ReviewPhoto photo={item.photoUrl} alt={`Foto ${item.group} untuk ${item.cell}`} />
          <div className={cards.words}><h2 className={cards.title}>{item.cell}</h2><p className={cards.team}>{item.group}</p></div>
          <Button block variant="secondary" icon={<RotateCcw />} loading={busy === `${item.id}:batal`} disabled={!!busy && busy !== `${item.id}:batal`} onClick={() => setUndoing(item)}>Batalkan persetujuan</Button>
        </section>)}
      </div>}
    </ScreenContent>
    <ReasonSheet open={!!rejecting} subject={rejecting ? `${rejecting.group}, ${rejecting.cell}` : undefined} reasons={review.reasons} busy={!!busy} sending={sending}
      onClose={() => setRejecting(null)} onPick={reason => { if (rejecting) void decide(rejecting, "ulangi", reason); }} />
    <ConfirmDialog open={!!undoing} title="Batalkan persetujuan foto ini?" body={`Kotak "${undoing?.cell ?? ""}" milik ${undoing?.group ?? ""} hilang dari papannya, dan fotonya kembali ke Perlu dicek.`} confirmLabel="Batalkan persetujuan" cancelLabel="Tidak jadi"
      onCancel={() => setUndoing(null)} onConfirm={() => { if (undoing) void decide(undoing, "batal"); }} />
  </>;
}
