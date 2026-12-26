"use client";

import { useEffect, useState } from "react";
import { Check, Image as ImageIcon, RotateCcw } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Segmented, Sheet, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { bingoTimeLeft, type BingoHours, type BingoReview, type BingoReviewItem } from "@/lib/main-wam/bingo";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { mainWamApi } from "@/lib/routes";
import css from "../game.module.css";

type Action = "sah" | "ulangi" | "batal";

function timeLeftText(hours: BingoHours, now: number): string {
  const left = bingoTimeLeft(hours, now);
  return left.kind === "jalan" ? `Sisa waktu ${left.minutes} menit` : left.kind === "belum" ? `Mulai ${hhmm(hours.startsAt)}` : "Waktu habis";
}

/** Kendali panitia Night Bingo: antrean tinjauan, audit lolos, pratinjau layar TV tanpa peringkat. */
export function BingoControlScreen({ initial }: { initial: BingoReview }) {
  const [tab, setTab] = useState<"tinjau" | "audit" | "tv">("tinjau");
  const [review, setReview] = useState<BingoReview>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<BingoReviewItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();
  const items = review.items;
  const demo = review.mode === "demo";

  // A live queue: read again every 20 seconds while the screen is in front.
  useEffect(() => {
    if (review.mode !== "nyata") return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState !== "visible") return;
      mwRequest<BingoReview>(mainWamApi.bingoReview).then(({ data }) => setReview(data)).catch(() => undefined);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [review.mode]);

  function applyLocal(id: string, status: BingoReviewItem["status"] | null) {
    setReview(prev => {
      const before = prev.items.find(i => i.id === id);
      const sahDelta = before ? (status === "sah" && before.status !== "sah" ? 1 : before.status === "sah" && status !== "sah" ? -1 : 0) : 0;
      return { ...prev, sahCells: Math.max(0, prev.sahCells + sahDelta), items: status ? prev.items.map(i => i.id === id ? { ...i, status } : i) : prev.items.filter(i => i.id !== id) };
    });
  }

  async function decide(item: BingoReviewItem, action: Action, reason?: string) {
    const msg = action === "sah" ? "Foto disahkan" : action === "ulangi" ? "Diminta ulangi" : "Persetujuan dibatalkan";
    const next = action === "sah" ? "sah" : action === "batal" ? "tinjau" : null;
    if (demo) {
      applyLocal(item.id, next);
      setRejecting(null);
      toast.show({ text: msg, tone: action === "sah" ? "success" : "info" });
      return;
    }
    setBusy(`${item.id}:${action}${reason ? `:${reason}` : ""}`);
    try {
      await mwRequest(mainWamApi.bingoReviewAction(item.id), { method: "POST", json: reason ? { action, reason } : { action } });
      applyLocal(item.id, next);
      setRejecting(null);
      toast.show({ text: msg, tone: action === "sah" ? "success" : "info" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      mwRequest<BingoReview>(mainWamApi.bingoReview).then(({ data }) => setReview(data)).catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Segmented<"tinjau" | "audit" | "tv">
          label="Tab Night Bingo"
          value={tab}
          onChange={setTab}
          options={[
            { value: "tinjau", label: "Tinjauan" },
            { value: "audit", label: "Audit" },
            { value: "tv", label: "Layar TV" },
          ]}
        />
        {demo && <Banner tone="warning">Mode demo · data contoh, keputusan tidak disimpan.</Banner>}
        {review.mode === "menunggu" && <Banner tone="warning">Night Bingo menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        {tab === "tv" ? (
          <div className={css.stage16x9}>
            <span className={css.kickerDark}>MALAM HARI 2 · RAB 6 JAN · NIGHT BINGO LIVE</span>
            <p className={css.stageVotes}>{review.sahCells} kotak sah</p>
            <p className={css.bodyDark}>{review.groups} kelompok bermain · Tanpa peringkat</p>
            <Pill tone="onmedia">{timeLeftText(review.hours, now)}</Pill>
          </div>
        ) : (
          <div className={css.stack}>
            {items.filter(i => tab === "tinjau" ? i.status === "tinjau" : i.status === "sah").map(item => (
              <section key={item.id} className={css.card}>
                <div className={css.row}>
                  <div>
                    <p className={css.kicker}>{item.group}</p>
                    <h2 className={css.heading}>{item.cell}</h2>
                  </div>
                  <Pill tone={item.status === "sah" ? "success" : "warning"}>{item.status === "sah" ? "Sah" : "Menunggu"}</Pill>
                </div>
                {item.attempt > 1 && <p className={css.body}>Percobaan ke-{item.attempt}</p>}
                {item.note && <p className={css.body}>{item.note}</p>}
                <div className={css.rowWrap}>
                  {item.photoUrl && <Button size="m" variant="secondary" icon={<ImageIcon />} href={item.photoUrl} external>Lihat foto</Button>}
                  {tab === "tinjau" ? (
                    <>
                      <Button size="m" icon={<Check />} loading={busy === `${item.id}:sah`} disabled={!!busy && busy !== `${item.id}:sah`} onClick={() => void decide(item, "sah")}>Setuju</Button>
                      <Button size="m" variant="danger-outline" icon={<RotateCcw />} disabled={!!busy} onClick={() => setRejecting(item)}>Ulangi</Button>
                    </>
                  ) : (
                    <Button size="m" variant="danger-outline" icon={<RotateCcw />} loading={busy === `${item.id}:batal`} disabled={!!busy && busy !== `${item.id}:batal`} onClick={() => void decide(item, "batal")}>Batalkan persetujuan</Button>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

        <Sheet
          open={!!rejecting}
          onClose={() => setRejecting(null)}
          locked={!!busy}
          title="Alasan ulangi"
          subtitle={rejecting ? `${rejecting.group} · ${rejecting.cell}` : undefined}
        >
          {rejecting && (
            <div className={css.stack}>
              {review.reasons.map(reason => (
                <Button key={reason} block variant="secondary" loading={busy === `${rejecting.id}:ulangi:${reason}`} disabled={!!busy && busy !== `${rejecting.id}:ulangi:${reason}`} onClick={() => void decide(rejecting, "ulangi", reason)}>
                  {reason}
                </Button>
              ))}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
