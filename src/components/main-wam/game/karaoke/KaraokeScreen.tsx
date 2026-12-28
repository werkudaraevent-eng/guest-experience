"use client";

import { useState } from "react";
import { Lock, Mic } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { activeTurn, isScored, KARAOKE_SCORE_MAX, karaokeHint, placeText, sameRound, SECOND_ROUND_FREE, withRounds, type KaraokeMarks, type KaraokeView } from "@/lib/main-wam/karaoke";
import { mainWamApi } from "@/lib/routes";
import { ScoreSlider } from "./ScoreSlider";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

/**
 * Karaoke Battle HP peserta & BOD, dari data tersimpan (src/lib/server/main-wam/karaoke.ts). Kelompok
 * tampil bergiliran dan langsung dinilai, tanpa lawan (pemilik, 26 Des 2026). Peserta dan
 * juri BOD memakai layar yang sama persis, slider 1 sampai 100; hanya bobot akhirnya yang berbeda, dan itu tidak disebut di sini (pemilik, 28 Des 2026). Nilai TIDAK PERNAH tampil di HP maupun layar besar; hanya
 * jumlah suara masuk. Mode demo tanpa jadwal tersimpan: data contoh, nilai tidak dikirim.
 */
export function KaraokeScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView] = useKaraokeView(mainWamApi.karaoke, initial);
  const [scores, setScores] = useState<KaraokeMarks>({});
  const [sentLocal, setSentLocal] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const toast = useToast();

  const me = view.me ?? { groupId: null, groupName: "", isBod: false, mine: null };
  // The stage screen is still turning: this phone does not tell the order first.
  const turns = view.shuffling ? [] : view.turns;
  const turn = activeTurn(turns, view.live);
  const onStage = !!turn && turn.id === view.live.activeId;
  const scoring = onStage && view.live.voting ? turn : null;
  // Mine is about one performance: a new kelompok on stage starts empty.
  const performance = scoring?.id ?? null;
  const sent = !!performance && (view.demo ? sentLocal === performance : !!me.mine);
  const isEditing = !!performance && editing === performance;
  const ready = view.criteria.every(({ id }) => scores[id] !== undefined);
  const names = new Intl.ListFormat("id-ID").format(view.criteria.map(item => item.label));
  const isOwnTeam = !!scoring?.groupId && scoring.groupId === me.groupId;
  const showForm = !!scoring && !isOwnTeam && (!sent || isEditing);
  const { audience, audienceTotal, bod, bodTotal } = view.counts;
  const rounds = withRounds(turns);
  const listed = sameRound(rounds, turn?.id);
  const judged = !turn || isScored({ turns, live: view.live }, turn);

  const [formFor, setFormFor] = useState<string | null>(null);
  if (performance !== formFor) {
    setFormFor(performance);
    setScores(me.mine && performance ? { ...me.mine } : {});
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
      const { data } = await praWamRequest<KaraokeView>(mainWamApi.karaoke, { method: "POST", json: { turnId: scoring.id, ...Object.fromEntries(view.criteria.map(({ id }) => [id, scores[id]])) } });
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
      <div className={css.stack}>
        <section className={`${css.card} ${css.cardDark}`}>
          <div className={css.row}>
            <span className={css.kickerDark}>{turn ? placeText(rounds, turn.id).toUpperCase() : "MALAM HARI 1 · SEL 5 JAN"}</span>
            <Pill tone="onmedia">{view.shuffling ? "Diacak" : statusPill}</Pill>
          </div>
          <h2 className={css.heading}>{view.shuffling ? "Urutan sedang diacak" : turn?.group ?? "Karaoke Battle"}</h2>
          {scoring ? (
            <p className={css.bodyDark}>{audience + bod} dari {audienceTotal + bodTotal} sudah menilai</p>
          ) : (
            <p className={css.bodyDark}>{view.shuffling ? "Lihat putarannya di layar panggung." : !turn ? "Jadwal tampil belum diatur panitia." : !judged ? SECOND_ROUND_FREE : turn.status === "selesai" ? "Penilaian untuk kelompok ini sudah ditutup." : "Penilaian dibuka panitia saat kelompok ini tampil."}</p>
          )}
        </section>

        {!judged ? null : !scoring ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Cara menilai</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>Kelompok tampil bergiliran. Nilai tiap kelompok, kecuali kelompokmu sendiri. {names}. {view.criteria.length > 1 ? "Masing-masing dinilai" : "Dinilai"} 1 sampai {KARAOKE_SCORE_MAX}.</p>
          </section>
        ) : isOwnTeam ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Kelompokmu sedang dinilai</h2>
              <Lock size={20} aria-hidden />
            </div>
            <p className={css.body}>Kelompokmu tidak menilai dirinya sendiri.</p>
          </section>
        ) : showForm ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>Nilai {scoring.group}</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>{view.criteria.length > 1 ? "Geser nilai tiap kriteria, lalu kirim." : "Geser nilainya, lalu kirim."} 1 paling rendah, {KARAOKE_SCORE_MAX} paling bagus. Bisa diubah selama penilaian dibuka.</p>

            {view.criteria.map(item => {
              const hint = karaokeHint(item);
              return (
                <div key={item.id} className={css.scoreInputRow}>
                  <div className={css.row}>
                    <h3 className={css.body}><b>{item.label}</b></h3>
                    {item.weight !== null && <span className={css.body}>{item.weight}%</span>}
                  </div>
                  {hint && <p className={css.body}>{hint}</p>}
                  <ScoreSlider label={item.label} value={scores[item.id]} onChange={value => setScores(prev => ({ ...prev, [item.id]: value }))} />
                </div>
              );
            })}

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

        {turns.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Urutan tampil{(listed[0]?.round ?? 1) > 1 ? " putaran kedua" : ""}</h2>
            {listed.map(t => (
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
