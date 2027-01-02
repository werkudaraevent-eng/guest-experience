"use client";

import { useState } from "react";
import { Lock, Mic } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { activeTurn, isWholePodium, KARAOKE_SCORE_MAX, karaokeHint, placeOf, sameRound, withRounds, type KaraokeMarks, type KaraokeView } from "@/lib/main-wam/karaoke";
import { KARAOKE_NAME } from "@/lib/main-wam/games";
import { mainWamApi } from "@/lib/routes";
import { shareText } from "@/lib/main-wam/penilaian";
import { useGameWords } from "../useGameWords";
import { FavoritCard } from "./FavoritCard";
import { PodiumCard } from "./PodiumCard";
import { ScoreSlider } from "./ScoreSlider";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

/**
 * Werkudara Got Talent: Karaoke Night di HP peserta & BOD, dari data tersimpan (src/lib/server/main-wam/karaoke.ts). Kelompok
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
  const { t, known, locale } = useGameWords("karaoke");

  const me = view.me ?? { groupId: null, groupName: "", isBod: false, mine: null };
  const { turns } = view;
  const podium = view.podium ?? null;
  const turning = view.order === "roda";
  const turn = activeTurn(turns, view.live);
  const scoring = turn && view.live.voting ? turn : null;
  // Mine is about one performance: a new kelompok on stage starts empty.
  const performance = scoring?.id ?? null;
  const sent = !!performance && (view.demo ? sentLocal === performance : !!me.mine);
  const isEditing = !!performance && editing === performance;
  const ready = view.criteria.every(({ id }) => scores[id] !== undefined);
  const names = new Intl.ListFormat(locale).format(view.criteria.map(item => shareText({ ...item, label: known(item.label) })));
  // Only a participant waits while their own kelompok is scored; a BOD scores every one (owner, 2 Jan 2027).
  const isOwnTeam = !me.isBod && !!scoring?.groupId && scoring.groupId === me.groupId;
  const showForm = !!scoring && !isOwnTeam && (!sent || isEditing);
  const { audience, audienceTotal, bod, bodTotal } = view.counts;
  const rounds = withRounds(turns);
  const listed = sameRound(rounds, turn?.id);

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
      toast.show({ text: t("karaoke.sent"), tone: "success" });
      return;
    }
    setSending(true);
    try {
      const { data } = await praWamRequest<KaraokeView>(mainWamApi.karaoke, { method: "POST", json: { turnId: scoring.id, ...Object.fromEntries(view.criteria.map(({ id }) => [id, scores[id]])) } });
      setView(data);
      setEditing(null);
      toast.show({ text: t("karaoke.sent"), tone: "success" });
    } catch (error) {
      toast.show({ text: known(errorText(error)), tone: "error" });
    } finally {
      setSending(false);
    }
  }

  const favorit = view.favorit ?? null;
  const statusPill = t(favorit ? "karaoke.pill.told" : scoring ? "karaoke.pill.open" : turn?.status === "selesai" ? "karaoke.pill.done" : turn?.status === "berlangsung" ? "karaoke.pill.now"
    : turn && view.live.screenMode === "tampil" ? "karaoke.pill.next" : "karaoke.pill.waiting");
  const place = turn && !podium && !favorit ? placeOf(rounds, turn.id) : null;
  const winners = podium && isWholePodium(podium) ? podium.rows.filter(row => row.rank === 1).map(row => row.name) : null;
  const many = view.criteria.length > 1;

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={`${css.card} ${css.cardDark}`}>
          <div className={css.row}>
            <span className={css.kickerDark}>{place ? t(place.second ? "karaoke.placeSecond" : "karaoke.place", { n: place.n, total: place.total }).toUpperCase() : t("karaoke.day")}</span>
            <Pill tone="onmedia">{podium ? "Podium" : turning ? t("karaoke.pill.wheel") : statusPill}</Pill>
          </div>
          <h2 className={css.heading}>{winners ? t("karaoke.winner", { names: new Intl.ListFormat(locale).format(winners) }) : podium ? t("karaoke.whoWins") : turning ? t("karaoke.whoFirst") : favorit ? t("karaoke.favorit") : turn?.group ?? KARAOKE_NAME}</h2>
          {podium || favorit ? null : scoring ? (
            <p className={css.bodyDark}>{t("karaoke.voted", { n: audience + bod, total: audienceTotal + bodTotal })}</p>
          ) : (
            <p className={css.bodyDark}>{turning ? t("karaoke.wheel") : !turn ? (!turns.length ? t("karaoke.noOrder") : view.order === "tertutup" ? t("karaoke.orderClosed") : t("karaoke.first", { name: turns[0].group })) : t(turn.status === "selesai" ? "karaoke.closed" : "karaoke.soon")}</p>
          )}
        </section>

        {podium && <PodiumCard podium={podium} />}
        {favorit && <FavoritCard favorit={favorit} />}
        {podium || favorit ? null : !scoring ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>{t("karaoke.how")}</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>{t("karaoke.how.turns")} {t(me.isBod ? "karaoke.how.every" : "karaoke.how.others")} {t(many ? "karaoke.how.many" : "karaoke.how.one", { names, max: KARAOKE_SCORE_MAX })}</p>
          </section>
        ) : isOwnTeam ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>{t("karaoke.own")}</h2>
              <Lock size={20} aria-hidden />
            </div>
            <p className={css.body}>{t("karaoke.known.refuse.own")}</p>
          </section>
        ) : showForm ? (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>{t("karaoke.score", { name: scoring.group })}</h2>
              <Mic size={20} aria-hidden />
            </div>
            <p className={css.body}>{t(many ? "karaoke.slide.many" : "karaoke.slide.one", { max: KARAOKE_SCORE_MAX })}</p>

            {view.criteria.map(item => {
              const hint = karaokeHint(item), label = known(item.label);
              return (
                <div key={item.id} className={css.scoreInputRow}>
                  <div className={css.row}>
                    <h3 className={css.body}><b>{label}</b></h3>
                    <span className={css.body}>{item.weight}%</span>
                  </div>
                  {hint && <p className={css.body}>{known(hint)}</p>}
                  <ScoreSlider label={label} value={scores[item.id]} onChange={value => setScores(prev => ({ ...prev, [item.id]: value }))} />
                </div>
              );
            })}

            <Button block disabled={!ready || sending} onClick={submit}>
              {t(sent ? "karaoke.saveChange" : "karaoke.send")}
            </Button>
          </section>
        ) : (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>{t("karaoke.sent")}</h2>
            <p className={css.body}>{t("karaoke.thanks", { name: scoring.group })}</p>
            <Button variant="secondary" block onClick={() => setEditing(performance)}>{t("karaoke.change")}</Button>
          </section>
        )}

        {turns.length > 0 && view.order === "terbuka" && !podium && (
          <section className={css.card}>
            <h2 className={css.heading}>{t((listed[0]?.round ?? 1) > 1 ? "karaoke.orderSecond" : "karaoke.order")}</h2>
            {listed.map((row, i) => (
              <div key={row.id} className={css.row}>
                <p className={css.body}><b>{i + 1}</b> · {row.group}</p>
                <Pill tone={row.status === "berlangsung" ? "active" : row.status === "selesai" ? "success" : "neutral"}>
                  {t(row.status === "berlangsung" ? "karaoke.pill.now" : row.status === "selesai" ? "karaoke.pill.done" : "karaoke.pill.waiting")}
                </Pill>
              </div>
            ))}
          </section>
        )}

        {view.demo && <Banner tone="warning">{t("karaoke.demo")}</Banner>}
        {!view.demo && !view.migrated && <Banner tone="warning">{t("karaoke.update", { name: KARAOKE_NAME })}</Banner>}
      </div>
    </ScreenContent>
  );
}
