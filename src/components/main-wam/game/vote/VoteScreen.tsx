"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import type { VoteForMe, VoteStatus } from "@/lib/main-wam/vote";
import { mainWamApi } from "@/lib/routes";
import { failText, MwRequestError, mwRequest } from "../../peserta/request";
import { LiveLink } from "../../layar/LiveLink";
import css from "../game.module.css";

const PILL: Record<VoteStatus, { tone: "success" | "warning" | "neutral"; text: string }> = {
  dibuka: { tone: "success", text: "Dibuka" },
  menunggu: { tone: "warning", text: "Menunggu" },
  selesai: { tone: "neutral", text: "Selesai" },
};

/** An open screen asks again this often, so "Buka" and "Tutup" of the panitia reach it without a reload. */
const VOTE_POLL_MS = 15_000;

/**
 * Vote umum (FigCraft halaman 21b): penilaian skala 1 sampai 5 kotak angka, satu penilaian per orang per
 * sesi (bisa diubah selama dibuka). Sesi yang dibuka, atau sesi berikutnya, dari server; kelompok sendiri
 * tidak ikut dinilai. Mode demo tanpa sesi tersimpan: data contoh, tidak disimpan.
 */
export function VoteScreen({ isBod = false, initial }: { isBod?: boolean; initial: VoteForMe }) {
  const [view, setView] = useState(initial);
  const active = view.vote;
  const [scores, setScores] = useState<Record<string, number>>(() => active?.mine ?? {});
  const [sent, setSent] = useState(!!active?.mine);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // The panitia opened, closed or changed the vote. Scores not sent yet stay while it is the same vote.
  const follows = view.migrated && !view.demo;
  const shownId = active?.id ?? null;
  useEffect(() => {
    if (!follows) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<VoteForMe>(mainWamApi.generalVote).then(({ data }) => {
        setView(data);
        if ((data.vote?.id ?? null) === shownId) return;
        setScores(data.vote?.mine ?? {});
        setSent(!!data.vote?.mine);
      }).catch(() => undefined);
    };
    const timer = window.setInterval(check, VOTE_POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [follows, shownId]);

  async function reread() {
    try {
      const { data } = await mwRequest<VoteForMe>(mainWamApi.generalVote);
      setView(data);
      setScores(data.vote?.mine ?? {});
      setSent(!!data.vote?.mine);
    } catch { /* The toast already says what happened; the screen stays. */ }
  }

  async function send() {
    if (!active || saving) return;
    if (view.demo) { setSent(true); toast.show({ text: "Vote berhasil dikirim", tone: "success" }); return; }
    setSaving(true);
    try {
      const { data } = await mwRequest<VoteForMe>(mainWamApi.generalVote, {
        method: "POST",
        json: { sessionId: active.id, scores: active.options.map(opt => ({ optionId: opt.id, score: scores[opt.id] })) },
      });
      setView(data);
      setScores(data.vote?.mine ?? {});
      setSent(true);
      toast.show({ text: "Vote berhasil dikirim", tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      if (error instanceof MwRequestError && (error.status === 409 || error.status === 404)) await reread();
    } finally { setSaving(false); }
  }

  if (!active) {
    return (
      <ScreenContent>
        <LiveLink game="vote" />
        <div className={css.stack}>
          <section className={css.card}>
            <span className={css.kicker}>VOTE UMUM</span>
            <h2 className={css.heading}>Belum ada vote</h2>
            <p className={css.body}>Vote dibuka panitia saat acaranya tiba.</p>
          </section>
        </div>
      </ScreenContent>
    );
  }

  const open = active.status === "dibuka";
  const allFilled = active.options.every(opt => scores[opt.id] !== undefined);
  const pill = PILL[active.status];

  return (
    <ScreenContent>
      <LiveLink game="vote" />
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <span className={css.kicker}>VOTE UMUM</span>
            <Pill tone={pill.tone}>{pill.text}</Pill>
          </div>
          <h2 className={css.heading}>{active.title}</h2>
          {active.description && <p className={css.body}>{active.description}</p>}
          {isBod && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Penilaian Juri BOD</Pill>}
          {!open && <p className={css.body}>Vote dibuka panitia saat sesinya mulai.</p>}
          {open && active.ownLeftOut && <p className={css.body}>Kelompokmu tidak ikut dinilai.</p>}
          {view.demo && <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>}
        </section>

        {!open ? null : sent ? (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>Penilaian terkirim</h2>
            <p className={css.body}>Terima kasih sudah berpartisipasi pada {active.title}.</p>
            <Button variant="secondary" block onClick={() => setSent(false)}>Ubah pilihan</Button>
          </section>
        ) : (
          <div className={css.stack}>
            {active.options.map(opt => (
              <section key={opt.id} className={css.card}>
                <p className={css.heading}>{opt.label}</p>
                <div className={css.scale5} role="group" aria-label={`Nilai untuk ${opt.label}`}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      type="button"
                      className={`${css.scaleBtn} ${scores[opt.id] === n ? css.scaleBtnActive : ""}`}
                      aria-pressed={scores[opt.id] === n}
                      onClick={() => setScores(prev => ({ ...prev, [opt.id]: n }))}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <Button block disabled={!allFilled} loading={saving} loadingLabel="Mengirim" onClick={send}>
              Kirim penilaian
            </Button>
          </div>
        )}
      </div>
    </ScreenContent>
  );
}
