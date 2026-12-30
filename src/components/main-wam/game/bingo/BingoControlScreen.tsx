"use client";

import { useEffect, useState } from "react";
import { CircleCheck, RotateCcw } from "lucide-react";
import { ReasonSheet, ReviewCard, ReviewPhoto } from "@/components/main-wam/panitia/ReviewCard";
import cards from "@/components/main-wam/panitia/review.module.css";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, EmptyState, GroupBadge, Pill, Segmented, useToast } from "@/components/main-wam/ui";
import { BINGO_CLOSE_ASK, bingoDoorText, bingoGateInForce, bingoPhase, type BingoReview, type BingoReviewItem } from "@/lib/main-wam/bingo";
import { clock } from "@/lib/main-wam/panitia/format";
import { mainWamApi } from "@/lib/routes";
import { FreeReviewCards, useFreeQueue } from "../foto-bebas/FreeReview";
import type { FreeQueue } from "@/lib/main-wam/foto-bebas";
import css from "../game.module.css";
import wcss from "../wahana/wahana.module.css";

type Action = "sah" | "ulangi" | "batal";
type Tab = "cek" | "disetujui";

/** Kendali BNS Bingo Thriller: foto yang perlu dicek satu per satu, dan yang sudah disetujui untuk dibatalkan bila keliru. Layar TV dibuka dari ikon di kanan atas. */
export function BingoControlScreen({ initial, free: initialFree = null }: { initial: BingoReview; free?: FreeQueue | null }) {
  const free = useFreeQueue(initialFree);
  const [tab, setTab] = useState<Tab>("cek");
  const [review, setReview] = useState<BingoReview>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<BingoReviewItem | null>(null);
  const [closing, setClosing] = useState(false);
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

  async function door(action: "buka" | "tutup") {
    setClosing(false);
    if (demo) { setReview(prev => ({ ...prev, hours: { ...prev.hours, gate: bingoGateInForce({ state: action, at: new Date().toISOString() }, prev.hours) } })); return; }
    setBusy(`pintu:${action}`);
    try {
      const { data, message } = await mwRequest<BingoReview>(mainWamApi.bingoReview, { method: "POST", json: { action } });
      setReview(data);
      setNow(Date.now());
      toast.show({ text: message, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  const phase = bingoPhase(review.hours, now);
  const sending = rejecting && busy?.startsWith(`${rejecting.id}:ulangi:`) ? busy.slice(`${rejecting.id}:ulangi:`.length) : null;
  return <>
    <ScreenContent>
      {demo && <Banner tone="warning">Mode demo, data contoh. Keputusan tidak disimpan.</Banner>}
      {review.mode === "menunggu" && <Banner tone="warning">BNS Bingo Thriller menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
      {review.mode !== "menunggu" && <section className={css.card} aria-labelledby="bns-pintu">
        <div className={css.row}>
          <h2 id="bns-pintu" className={css.heading}>Game BNS</h2>
          <span suppressHydrationWarning><Pill tone={phase === "jalan" ? "success" : "neutral"}>{phase === "jalan" ? "Terbuka" : phase === "belum" ? "Belum mulai" : "Tertutup"}</Pill></span>
        </div>
        <p className={css.body} suppressHydrationWarning>{bingoDoorText(review.hours, now)}. {review.sahCells} kotak sudah disetujui.</p>
        {phase !== "jalan"
          ? <Button block loading={busy === "pintu:buka"} disabled={!!busy && busy !== "pintu:buka"} onClick={() => void door("buka")}>{phase === "belum" ? "Buka sekarang" : "Buka lagi"}</Button>
          : <Button block variant="secondary" loading={busy === "pintu:tutup"} disabled={!!busy && busy !== "pintu:tutup"} onClick={() => setClosing(true)}>Tutup game</Button>}
      </section>}
      {!!review.teams?.length && <section className={css.card} aria-labelledby="bns-kelompok">
        <div className={css.row}>
          <h2 id="bns-kelompok" className={css.heading}>Kelompok</h2>
          <Pill tone="neutral">{review.teams.filter(team => team.finishedAt !== null).length} dari {review.teams.length} selesai</Pill>
        </div>
        <ul className={wcss.sent}>
          {review.teams.map(team => <li key={team.number} className={css.row}>
            <GroupBadge number={team.number} label={`Kelompok ${team.number} ${team.name}`} size="s" />
            <span className={css.rideText}><span className={css.rideName}>{team.name}</span></span>
            {team.finishedAt !== null ? <Pill tone="success">Selesai{team.finishedAt && ` ${clock(team.finishedAt)}`}</Pill> : <Pill tone="neutral">{team.done} dari {team.total}</Pill>}
          </li>)}
        </ul>
      </section>}
      <Segmented<Tab> label="Foto BNS Bingo Thriller" value={tab} onChange={setTab}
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
    <ConfirmDialog open={closing} {...BINGO_CLOSE_ASK} onCancel={() => setClosing(false)} onConfirm={() => void door("tutup")} />
    <ConfirmDialog open={!!undoing} title="Batalkan persetujuan foto ini?" body={`Kotak "${undoing?.cell ?? ""}" milik ${undoing?.group ?? ""} hilang dari papannya, dan fotonya kembali ke Perlu dicek.`} confirmLabel="Batalkan persetujuan" cancelLabel="Tidak jadi"
      onCancel={() => setUndoing(null)} onConfirm={() => { if (undoing) void decide(undoing, "batal"); }} />
  </>;
}
