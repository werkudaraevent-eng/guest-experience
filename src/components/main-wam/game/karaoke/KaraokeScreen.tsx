"use client";

import { useState } from "react";
import { Lock, Mic, ShieldCheck } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { activeTurn, type KaraokeView } from "@/lib/main-wam/karaoke";
import { mainWamApi } from "@/lib/routes";
import { useKaraokeView } from "./useKaraokeView";
import { LiveLink } from "../../layar/LiveLink";
import css from "../game.module.css";

const QUICK = [50, 70, 85, 100] as const;

type Scores = { vocal: number | null; stage: number | null; teamwork: number | null };
const EMPTY: Scores = { vocal: null, stage: null, teamwork: null };

/**
 * Karaoke Battle HP peserta & BOD, dari data tersimpan (src/lib/server/main-wam/karaoke.ts). Kelompok
 * tampil bergiliran dan langsung dinilai, tanpa lawan (pemilik, 26 Des 2026). Nilai TIDAK PERNAH tampil di HP maupun layar besar; hanya
 * jumlah suara masuk. Mode demo tanpa jadwal tersimpan: data contoh, nilai tidak dikirim.
 */
export function KaraokeScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView] = useKaraokeView(mainWamApi.karaoke, initial);
  const [scores, setScores] = useState<Scores>(EMPTY);
  const [sentLocal, setSentLocal] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const toast = useToast();

  const me = view.me ?? { groupId: null, groupName: "", isBod: false, mine: null };
  const turn = activeTurn(view.turns, view.live);
  const onStage = !!turn && turn.id === view.live.activeId;
  const scoring = onStage && view.live.voting ? turn : null;
  // Mine is about one performance: a new kelompok on stage starts empty.
  const performance = scoring?.id ?? null;
  const isOwnTeam = !!scoring?.groupId && scoring.groupId === me.groupId;
  const sent = !!performance && (view.demo ? sentLocal === performance : !!me.mine);
  const isEditing = !!performance && editing === performance;
  const ready = scores.vocal !== null && scores.stage !== null && scores.teamwork !== null;
  const showForm = !!scoring && !isOwnTeam && (!sent || isEditing);
  const { audience, audienceTotal, bod, bodTotal } = view.counts;

  const [formFor, setFormFor] = useState<string | null>(null);
  if (performance !== formFor) {
    setFormFor(performance);
    setScores(me.mine && performance ? { ...me.mine } : EMPTY);
  }

  async function submit() {
    if (!ready || !scoring || sending) return;
    if (view.demo) {
      setSentLocal(performance);
      setEditing(null);
      toast.show({ text: "Nilaimu terkirim", tone: "success" });
      return;
    }
    setSending(true);
    try {
      const { data } = await praWamRequest<KaraokeView>(mainWamApi.karaoke, { method: "POST", json: { turnId: scoring.id, vocal: scores.vocal, stage: scores.stage, teamwork: scores.teamwork } });
      setView(data);
      setEditing(null);
      toast.show({ text: "Nilaimu terkirim", tone: "success" });
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
    } finally {
      setSending(false);
    }
  }

  const statusPill = scoring ? "Penilaian dibuka" : turn?.status === "selesai" ? "Selesai" : turn?.status === "berlangsung" ? "Sedang tampil"
    : turn && onStage && view.live.screenMode === "tampil" ? "Giliran tampil" : turn ? `Pukul ${turn.time}` : "Menunggu";

  return (
    <ScreenContent>
      <LiveLink game="karaoke" />
      <div className={css.stack}>
        <section className={`${css.card} ${css.cardDark}`}>
          <div className={css.row}>
            <span className={css.kickerDark}>{turn ? `PENAMPILAN ${turn.order} DARI ${view.turns.length}` : "MALAM HARI 1 · SEL 5 JAN"}</span>
            <Pill tone="onmedia">{statusPill}</Pill>
          </div>
          <h2 className={css.heading}>{turn?.group ?? "Karaoke Battle"}</h2>
          {scoring ? (
            <p className={css.bodyDark}>Sudah menilai: {audience} / {audienceTotal} penonton · BOD {bod} / {bodTotal}</p>
          ) : (
            <p className={css.bodyDark}>{!turn ? "Jadwal tampil belum diatur panitia." : turn.status === "selesai" ? "Penilaian untuk kelompok ini sudah ditutup." : "Penilaian dibuka panitia saat kelompok ini tampil."}</p>
          )}
          {me.isBod && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Penilaian BOD · bobot {view.bodWeight}%</Pill>}
        </section>

        {!scoring ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Yang dinilai</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>Kelompok tampil bergiliran dan langsung dinilai. Kriterianya Vokal dan harmoni, Aksi panggung, dan Kekompakan, masing-masing 0 sampai 100. Kelompokmu tidak menilai dirinya sendiri.</p>
          </section>
        ) : isOwnTeam ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Kelompokmu sedang dinilai</h2>
              <Lock size={20} aria-hidden />
            </div>
            <p className={css.body}>Kelompokmu tidak menilai dirinya sendiri. Saat ini {audience} penonton dan {bod} BOD sudah mengirim suara.</p>
          </section>
        ) : showForm ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Nilai {scoring.group}</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>Isi ketiga kriteria (0 sampai 100) lalu kirim. Kamu dapat mengubah nilai selama penilaian dibuka.</p>

            {([
              ["vocal", "Vokal dan harmoni"],
              ["stage", "Aksi panggung"],
              ["teamwork", "Kekompakan"],
            ] as const).map(([key, label]) => (
              <div key={key} className={css.scoreInputRow}>
                <div className={css.row}>
                  <span className={css.body}><b>{label}</b></span>
                  <span className={css.scoreVal}>{scores[key] ?? "-"}</span>
                </div>
                <div className={css.quickRow}>
                  {QUICK.map(val => (
                    <button
                      key={val}
                      type="button"
                      className={`${css.quickBtn} ${scores[key] === val ? css.quickBtnActive : ""}`}
                      onClick={() => setScores(prev => ({ ...prev, [key]: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <Button block disabled={!ready || sending} onClick={submit}>
              {sent ? "Simpan perubahan nilai" : "Kirim nilai"}
            </Button>
          </section>
        ) : (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>Nilaimu terkirim</h2>
            <p className={css.body}>Terima kasih sudah menilai {scoring.group}. Kamu masih dapat mengubah nilai selama penilaian dibuka.</p>
            <Button variant="secondary" block onClick={() => setEditing(performance)}>Ubah nilai</Button>
          </section>
        )}

        {view.turns.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Urutan tampil</h2>
            {view.turns.map(t => (
              <div key={t.id} className={css.row}>
                <p className={css.body}><b>{t.time}</b> · {t.group}</p>
                <Pill tone={t.status === "berlangsung" ? "active" : t.status === "selesai" ? "success" : "neutral"}>
                  {t.status === "berlangsung" ? "Sedang tampil" : t.status === "selesai" ? "Selesai" : "Menunggu"}
                </Pill>
              </div>
            ))}
          </section>
        )}

        {view.demo && <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>}
        {!view.demo && !view.migrated && <Banner tone="warning">Karaoke Battle menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
      </div>
    </ScreenContent>
  );
}
