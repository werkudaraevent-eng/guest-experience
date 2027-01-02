"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Shuffle, Trash2, Undo2 } from "lucide-react";
import { Fold } from "@/components/main-wam/panitia/Fold";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, ConfirmDialog, FilterChip, IconButton, Pill, ProgressBar, Sheet, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import {
  activeTurn,
  applyKaraokeStep,
  FAVORIT_NAME,
  favoritNames,
  favoritProblem,
  favoritStep,
  favoritWinners,
  isScoredRound,
  isWholePodium,
  KaraokeRefusal,
  movable,
  percentText,
  placeText,
  podiumOf,
  podiumProblem,
  sameRound,
  stepOf,
  upcomingTurn,
  wheelOrder,
  wheelProblem,
  withRounds,
  type KaraokeControlInput,
  type KaraokeScreenMode,
  type KaraokeTurn,
  type KaraokeView,
} from "@/lib/main-wam/karaoke";
import { placeLabel } from "@/lib/main-wam/award-night";
import { KARAOKE_NAME } from "@/lib/main-wam/games";
import { mainWamApi } from "@/lib/routes";
import { SpinWheel, useWheel, wheelLine } from "./SpinWheel";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

const MODES: { value: KaraokeScreenMode; label: string }[] = [
  { value: "tim", label: "Semua kelompok" }, { value: "jadwal", label: "Urutan tampil" }, { value: "tampil", label: "Yang sedang tampil" },
  { value: "vote", label: "Ajakan menilai" }, { value: "selesai", label: "Terima kasih" }, { value: "jeda", label: "Judul acara" },
];

/** While the wheel turns, in place of everything else: the wheel of the stage screen, and the order as far as it was told. */
function WheelCard({ turns, groups, shuffledAt, ago, onDone }: { turns: KaraokeTurn[]; groups: KaraokeView["groups"]; shuffledAt: string; ago: number; onDone: () => void }) {
  const order = turns.map(turn => ({ name: turn.group, number: groups.find(group => group.id === turn.groupId)?.number ?? null }));
  const state = useWheel(ago, order.length);
  const over = state.phase === "selesai";
  useEffect(() => { if (over) onDone(); }, [over, onDone]);
  if (over) return null;
  const { title, text } = wheelLine(state, order);
  return (
    <section className={css.card} aria-label="Roda urutan tampil">
      <div className={css.wheelHead} aria-live="polite">
        <p className={css.body}>{text}</p>
        <h2 className={css.title}>{title}</h2>
      </div>
      <div className={css.wheel}><SpinWheel order={order} state={state} seed={Date.parse(shuffledAt)} /></div>
      <ol className={css.turnList}>
        {turns.map((turn, i) => (
          <li key={turn.id} className={css.turnRow}><span className={css.turnPlace}>{i + 1}</span><span className={`${css.turnName} ${css.turnGrow}`}>{i < state.told ? turn.group : "Belum diputar"}</span></li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Ruang kontrol Karaoke Night, for one hand on location, from the saved data (src/lib/server/main-wam/karaoke.ts):
 * the kelompok in front with its counts, the next step as the one main button at the bottom (putar roda, panggil, buka
 * penilaian, tutup) with a line on when to press it, and the whole order, which only the panitia sees until the wheel has
 * told it. The wheel turns once, before the first performance, on the stage screen and here at the same moment, and always
 * tells the order as it is saved here (owner, 29 Dec 2026). It can be turned once more while nobody has been scored.
 * After the last performance the podium is opened from here, one place a press, from the last to the winner. "Reset Karaoke" puts everything back to the start, only in mode uji, so it is not
 * there on the evening itself.
 * Editing the order and what the TV shows (it follows the steps by itself) stay closed until needed.
 * A second round is added with one button, for fun, in the same order and without scores; after it everyone picks the
 * favourite, opened, closed and told from here (owner, 29 Dec 2026). That comes before the podium and changes nothing in it.
 * Closing asks first: a kelompok closed cannot be scored again. Mode demo without a saved schedule runs the same
 * steps on the phone only.
 */
export function KaraokeControlScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView, stale] = useKaraokeView(mainWamApi.karaokeControl, initial);
  const [busy, setBusy] = useState(false);
  /** The start of the wheel this phone has shown to the end. */
  const [told, setTold] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [removing, setRemoving] = useState<KaraokeTurn | null>(null);
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [arranging, setArranging] = useState(false);
  const toast = useToast();

  const turns = view.turns;
  const groupNames = view.groups.map(g => g.name);
  const screenMode = view.live.screenMode;
  const active = activeTurn(turns, view.live);
  const step = stepOf(active, view.live);
  const rounds = withRounds(turns);
  const activeRound = rounds.find(t => t.id === active?.id)?.round ?? 1;
  const scored = isScoredRound(activeRound);
  const hasSecond = rounds.some(t => t.round > 1);
  const upNext = upcomingTurn(turns, active?.id ?? null);
  const free = movable(rounds, active?.id ?? null).map(turn => turn.id);
  const podium = view.podium ?? null;
  const canPodium = !podiumProblem(view);
  const toldPlaces = podium ? Math.min(podium.opened, podium.count) : 0;
  const nextPlace = podium && podium.opened < podium.count ? podium.rows[podium.count - podium.opened - 1] : null;
  const tied = podium ? podium.rows.filter(row => podium.rows.some(other => other !== row && other.rank === row.rank)) : [];
  const { audience, audienceTotal, bod: bodVotes, bodTotal } = view.counts;
  const shuffledAt = view.shuffledAt ?? null;
  const wheel = view.order === "roda" && shuffledAt && shuffledAt !== told ? shuffledAt : null;
  /** Nobody but the panitia knows the order yet. */
  const closed = view.order === "tertutup";
  const again = !closed && !wheelProblem(view);
  const wheelDone = useCallback(() => setTold(shuffledAt), [shuffledAt]);
  const savedVotes = view.savedVotes ?? 0;
  const favorit = view.favorit ?? null;
  const canFavorit = !favoritProblem(view);

  /** One step: on the server, or on this phone for Mode demo's sample. True when it went through. */
  async function run(input: KaraokeControlInput, done?: string): Promise<boolean> {
    if (view.demo) {
      const demoTally = view.groups.map((group, i) => ({ id: group.id, number: group.number ?? 0, name: group.name, votes: i ? 0 : 1, percent: i ? 0 : 100 }));
      try {
        const next = applyKaraokeStep(view, input, { groups: view.groups, newId: () => `krk-${crypto.randomUUID()}`, told: view.order !== "tertutup" });
        setView({ ...view, ...next, ...(input.action === "spin" ? { order: "roda", shuffledAt: new Date().toISOString(), shuffledAgo: 0 } : input.action === "reset" ? { order: "tertutup", shuffledAt: null, savedVotes: 0 } : {}),
          favorit: input.action === "favorit" ? { ...favoritStep(view.favorit ?? null, input.step, 1), teams: demoTally, voted: 1, total: 1, winners: input.step === "umumkan" ? demoTally.slice(0, 1) : [], tally: input.step === "buka" ? undefined : demoTally } : input.action === "reset" ? null : view.favorit,
          podium: input.action === "podium" && input.opened !== null ? podiumOf(view.groups.map((group, i) => ({ id: group.id, rank: i + 1 })), input.opened, view.groups, true) : null });
      } catch (error) {
        toast.show({ text: error instanceof KaraokeRefusal ? error.message : "Langkah belum dapat dijalankan.", tone: "error" });
        return false;
      }
      if (done) toast.show({ text: done, tone: "success" });
      return true;
    }
    if (busy) return false;
    setBusy(true);
    try {
      const { data } = await praWamRequest<KaraokeView>(mainWamApi.karaokeControl, { method: "POST", json: input });
      setView(data);
      if (done) toast.show({ text: done, tone: "success" });
      return true;
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const main = (label: string, onClick: () => void, variant: "primary" | "secondary" = "primary") => <Button block variant={variant} disabled={busy} onClick={onClick}>{label}</Button>;
  const paused = step === "idle" && active?.status === "berlangsung";
  /** Its place in its own round, as the wheel's list shows it. */
  const placeOf = (turn: { id: string; round: number }) => rounds.filter(other => other.round === turn.round).findIndex(other => other.id === turn.id) + 1;
  /** When to press the button below. */
  const hint = step === "idle" && !scored ? "Putaran kedua tidak dinilai. Tekan tombol di bawah sesudah penampilannya selesai." : step === "vote" ? "Tunggu sampai penonton dan juri selesai menilai, lalu tutup penilaian."
    : step === "done" ? (upNext ? `Panggil ${upNext.group} ke panggung.` : podium ? "Podium sedang tampil di layar TV." : hasSecond ? (!favorit ? "Semua kelompok sudah tampil dua kali. Buka vote Favorit, lalu podium." : favorit.phase === "buka" ? "Peserta sedang memilih Favorit di HP." : favorit.phase === "tutup" ? "Vote Favorit sudah ditutup. Umumkan pemenangnya." : "Favorit sudah diumumkan. Lanjut ke podium.") : "Semua kelompok sudah tampil. Tambah putaran kedua dulu kalau mau, baru buka podium.")
      : paused ? "Penilaian sedang dijeda. Lanjutkan kalau sudah siap." : "Tunggu penampilannya selesai, lalu buka penilaian.";

  const callNext = closed && turns.length > 0 ? main("Putar roda", () => void run({ action: "spin" })) : upNext && main(`Panggil ${upNext.group}`, () => void run({ action: "next" }));
  const tell = (opened: number | null) => () => void run({ action: "podium", opened });
  const podiumStep = !canPodium ? null : !podium ? main("Buka podium", tell(0))
    : nextPlace ? main(`Buka ${placeLabel(nextPlace.rank).toLowerCase()}`, tell(podium.opened + 1))
      : !isWholePodium(podium) ? main("Tampilkan podium lengkap", tell(podium.count + 1)) : main("Tutup podium", tell(null), "secondary");
  const favor = (to: "buka" | "tutup" | "umumkan" | "sembunyi") => () => void run({ action: "favorit", step: to });
  const favoritMain = podium || !canFavorit || favorit?.phase === "umum" ? null : !favorit ? main("Buka vote Favorit", favor("buka")) : favorit.phase === "buka" ? main("Tutup vote Favorit", favor("tutup")) : main("Umumkan Favorit", favor("umumkan"));
  const nextStep = callNext || favoritMain || podiumStep;

  if (wheel) return (
    <ScreenContent>
      <WheelCard key={wheel} turns={wheelOrder(turns)} groups={view.groups} shuffledAt={wheel} ago={view.shuffledAgo ?? 0} onDone={wheelDone} />
    </ScreenContent>
  );

  return <>
    <ScreenContent>
      <div className={css.stack}>
        {stale && <Banner tone="offline" title="Sambungan terputus">Angka di layar ini mungkin belum yang terbaru.</Banner>}
        {!view.demo && !view.migrated && <Banner tone="warning">{KARAOKE_NAME} menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        {view.orderLate && <Banner tone="warning">Layar TV belum menampilkan urutannya. Periksa layarnya; HP peserta ikut menunggu sampai penilaian pertama dibuka.</Banner>}

        {active ? (
          <section className={css.card} aria-label="Kelompok yang tampil">
            <div className={css.row}>
              <p className={css.body}>{placeText(rounds, active.id)}</p>
              <Pill tone={step === "vote" ? "success" : "neutral"} dot={step === "vote"}>{step === "vote" ? "Sedang dinilai" : step === "done" ? "Selesai" : paused ? "Dijeda" : scored ? "Belum dinilai" : "Tidak dinilai"}</Pill>
            </div>
            <h2 className={css.title}>{active.group}</h2>
            {(step !== "idle" || paused) && scored && <>
              <ProgressBar labelSize="subtitle" label="Penonton" valueText={`${audience} dari ${audienceTotal}`} value={audience} max={Math.max(1, audienceTotal)} />
              {bodTotal > 0 && <ProgressBar labelSize="subtitle" label="Juri BOD" valueText={`${bodVotes} dari ${bodTotal}`} value={bodVotes} max={bodTotal} />}
            </>}
            <p className={css.body}>{hint}</p>
          </section>
        ) : (
          <section className={css.card}>
            <h2 className={css.heading}>{!turns.length ? "Belum ada urutan tampil" : closed ? "Siapa tampil dulu?" : "Urutan sudah diumumkan"}</h2>
            <p className={css.body}>{turns.length ? (closed ? "Tekan Putar roda. Roda di layar panggung mengumumkan semua urutan satu per satu, persis seperti daftar di bawah." : `Panggil ${upNext?.group} ke panggung.`) : "Buat urutannya dulu dengan Acak urutan di bawah, atau tambah kelompok satu per satu."}</p>
            {again && <Button block variant="secondary" icon={<RotateCcw />} disabled={busy} onClick={() => setAsking(true)}>Putar ulang roda</Button>}
          </section>
        )}

        {podium && (
          <section className={css.card} aria-label="Podium">
            <div className={css.row}>
              <h2 className={css.heading}>Podium</h2>
              <Pill tone="neutral">{isWholePodium(podium) ? "Podium lengkap" : `${toldPlaces} dari ${podium.count} dibuka`}</Pill>
            </div>
            <p className={css.body}>Persennya hasil gabungan semua penilaian. Daftar lengkap ini hanya ada di layar panitia. HP peserta menunggu layar TV menampilkannya. Poin Karaoke masuk Klasemen sesudah podium selesai.</p>
            {podium.screenLate && <Banner tone="warning">Layar TV belum menampilkan langkah terakhir. Periksa layarnya; HP peserta ikut menunggu.</Banner>}
            {tied.length > 0 && <Banner tone="warning">{new Intl.ListFormat("id-ID").format(tied.map(row => row.name))} bernilai sama, jadi peringkatnya juga sama.</Banner>}
            <ol className={css.turnList}>
              {podium.rows.map(row => (
                <li key={row.position} className={css.turnRow}>
                  <span className={css.turnPlace}>{row.rank}</span>
                  <span className={`${css.turnName} ${css.turnGrow}`}>{row.name}{row.percent !== null && <span className={css.turnTime}>{percentText(row.percent)}</span>}</span>
                  <Pill tone={row.position > podium.count - podium.opened ? "success" : "neutral"}>{row.position > podium.count - podium.opened ? "Sudah dibuka" : "Belum"}</Pill>
                </li>
              ))}
            </ol>
            <div className={css.rowWrap}>
              {podium.opened > 0 && <Button size="m" variant="secondary" icon={<Undo2 />} disabled={busy} onClick={tell(podium.opened - 1)}>Mundur satu</Button>}
              {!isWholePodium(podium) && <Button size="m" variant="text" disabled={busy} onClick={tell(null)}>Tutup podium</Button>}
            </div>
          </section>
        )}

        {canFavorit && !podium && (
          <section className={css.card} aria-label={FAVORIT_NAME}>
            <div className={css.row}>
              <h2 className={css.heading}>{FAVORIT_NAME}</h2>
              {favorit && <Pill tone={favorit.phase === "buka" ? "success" : "neutral"} dot={favorit.phase === "buka"}>{favorit.phase === "buka" ? "Vote dibuka" : favorit.phase === "tutup" ? "Vote ditutup" : "Sudah diumumkan"}</Pill>}
            </div>
            <p className={css.body}>{!favorit ? "Tiap orang memilih satu penampilan putaran kedua, selain kelompoknya sendiri. Suara peserta dan BOD setara. Tidak memengaruhi podium dan Klasemen." : favorit.phase === "buka" ? "Perolehan suaranya baru terlihat di sini sesudah vote ditutup." : "Daftar ini hanya ada di layar panitia. Peserta dan layar TV hanya mendapat pemenangnya."}</p>
            {favorit?.screenLate && <Banner tone="warning">Layar TV belum menampilkan pemenangnya. Periksa layarnya; HP peserta ikut menunggu.</Banner>}
            {favorit && <ProgressBar labelSize="subtitle" label="Sudah memilih" valueText={`${favorit.voted} dari ${favorit.total}`} value={favorit.voted} max={Math.max(1, favorit.total)} />}
            {favorit?.tally && favoritWinners(favorit.tally).length > 1 && <Banner tone="warning">{favoritNames(favoritWinners(favorit.tally))} mendapat suara yang sama, jadi diumumkan bersama.</Banner>}
            {favorit?.tally && (
              <ol className={css.turnList}>
                {favorit.tally.map(row => (
                  <li key={row.id} className={css.turnRow}>
                    <span className={`${css.turnName} ${css.turnGrow}`}>{row.name}</span>
                    <span className={css.body}>{row.votes} suara, {percentText(row.percent)}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className={css.rowWrap}>
              {favorit?.phase === "tutup" && <Button size="m" variant="secondary" disabled={busy} onClick={favor("buka")}>Buka lagi</Button>}
              {favorit && favorit.phase !== "tutup" && !favorit.onScreen && <Button size="m" variant="secondary" disabled={busy} onClick={favor(favorit.phase === "umum" ? "umumkan" : "buka")}>Tampilkan lagi di TV</Button>}
              {(!favorit || favorit.phase === "tutup") && canPodium && <Button size="m" variant="text" disabled={busy} onClick={tell(0)}>Buka podium dulu</Button>}
            </div>
          </section>
        )}

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Urutan tampil</h2>
            {turns.length > 0 && <Button size="m" variant="text" onClick={() => setArranging(value => !value)}>{arranging ? "Selesai" : "Ubah"}</Button>}
          </div>
          {closed && turns.length > 0 && <p className={css.body}>Hanya panitia yang melihat urutan ini. Peserta dan layar TV baru tahu lewat roda.</p>}
          {turns.length > 0 && (
            <ol className={css.turnList}>
              {rounds.map(t => (
                <li key={t.id} className={css.turnRow}>
                  <span className={css.turnPlace}>{placeOf(t)}</span>
                  <span className={`${css.turnName} ${css.turnGrow}`}>{t.group}{t.round > 1 && <span className={css.turnTime}>Putaran kedua</span>}</span>
                  {t.id === active?.id && t.status !== "menunggu" || t.status === "selesai" ? (
                    <Pill tone={t.status === "selesai" ? "neutral" : "success"}>{t.status === "selesai" ? "Selesai" : paused ? "Dijeda" : "Dinilai"}</Pill>
                  ) : arranging ? (
                    <span className={css.turnTools}>
                      {free.includes(t.id) && <>
                        <IconButton icon={<ArrowUp />} label={`Naikkan ${t.group}`} disabled={busy || free[0] === t.id} onClick={() => void run({ action: "turn_move", id: t.id, by: -1 })} />
                        <IconButton icon={<ArrowDown />} label={`Turunkan ${t.group}`} disabled={busy || free[free.length - 1] === t.id} onClick={() => void run({ action: "turn_move", id: t.id, by: 1 })} />
                      </>}
                      <IconButton icon={<Trash2 />} label={`Hapus penampilan ${t.group}`} disabled={busy} onClick={() => setRemoving(t)} />
                    </span>
                  ) : t.id === active?.id ? <Pill tone="success">Giliran ini</Pill>
                    : t.id === upNext?.id && step !== "idle" && !closed ? <Pill tone="neutral">Berikutnya</Pill>
                      : closed ? null : <Button size="m" variant="secondary" disabled={busy || step === "vote"} aria-label={`Panggil ${t.group} dulu`} onClick={() => void run({ action: "next", id: t.id })}>Panggil dulu</Button>}
                </li>
              ))}
            </ol>
          )}
          {(closed && free.length > 1 || !turns.length) && <Button block size="m" variant="secondary" icon={<Shuffle />} disabled={!view.groups.length || busy} onClick={() => (turns.length ? setDrawing(true) : void run({ action: "shuffle" }, "Urutan tampil dibuat"))}>Acak urutan</Button>}
          {(arranging || !turns.length) && <Button block size="m" variant="secondary" icon={<Plus />} disabled={!view.groups.length || busy} onClick={() => setAdding(true)}>Tambah kelompok</Button>}
        </section>

        {turns.length > 0 && !hasSecond && (
          <section className={css.card}>
            <h2 className={css.heading}>Putaran kedua</h2>
            <p className={css.body}>Semua kelompok tampil sekali lagi untuk seru-seruan, dengan urutan yang sama dan tanpa nilai. Sesudahnya semua orang memilih {FAVORIT_NAME}.</p>
            <Button block variant="secondary" icon={<Plus />} disabled={busy} onClick={() => void run({ action: "second_add" }, "Putaran kedua ditambahkan")}>Tambah putaran kedua</Button>
          </section>
        )}

        <Fold title="Layar TV">
          <p className={css.body}>Layar TV mengikuti tombol di bawah dengan sendirinya. Ganti di sini hanya kalau perlu.{podium ? " Podium sedang tampil, dan memilih tampilan lain menutupnya." : favorit?.onScreen ? " Vote Favorit sedang tampil. Memilih tampilan lain hanya mengganti layar TV." : ""}</p>
          <div className={css.rowWrap} role="group" aria-label="Yang tampil di layar TV">
            {MODES.map(({ value, label }) => (
              <FilterChip key={value} selected={!podium && !favorit?.onScreen && screenMode === value} disabled={busy || (value === "vote" && step !== "vote")} onClick={() => void run({ action: "screen", mode: value })}>{label}</FilterChip>
            ))}
          </div>
          <section className={css.stage16x9} aria-label="Pratinjau layar besar">
            {podium ? (
              <>
                <span className={css.kickerDark}>PODIUM</span>
                <p className={css.stageBig}>{toldPlaces ? podium.rows[podium.count - toldPlaces].name : "Siapa juaranya?"}</p>
                <p className={css.bodyDark}>{isWholePodium(podium) ? "Podium lengkap" : toldPlaces ? placeLabel(podium.rows[podium.count - toldPlaces].rank) : "Belum ada yang dibuka"}</p>
              </>
            ) : favorit?.onScreen ? (
              <>
                <span className={css.kickerDark}>PENAMPILAN FAVORIT</span>
                <p className={css.stageBig}>{favorit.phase === "umum" ? favoritNames(favorit.winners) : favorit.phase === "buka" ? "Siapa favoritmu?" : "Siapa favoritnya?"}</p>
              </>
            ) : screenMode === "tim" ? (
              <>
                <span className={css.kickerDark}>SIAPA TAMPIL DULU?</span>
                <div className={css.rowWrap} style={{ justifyContent: "center" }}>
                  {groupNames.map(name => <Pill key={name} tone="onmedia">{name}</Pill>)}
                </div>
              </>
            ) : screenMode === "jadwal" ? (
              <>
                <span className={css.kickerDark}>URUTAN TAMPIL</span>
                <div className={css.stageList}>{sameRound(rounds, (active?.status === "selesai" ? upcomingTurn(rounds, active.id) ?? active : active)?.id).map((t, i) => <p key={t.id} className={css.bodyDark}>{i + 1}{closed ? "" : ` · ${t.group}`}</p>)}</div>
              </>
            ) : screenMode === "tampil" ? (
              <>
                <span className={css.kickerDark}>GILIRAN TAMPIL</span>
                <p className={css.stageBig}>{active?.group ?? KARAOKE_NAME}</p>
                {active && <p className={css.bodyDark}>{placeText(rounds, active.id)}</p>}
              </>
            ) : screenMode === "vote" ? (
              <>
                <span className={css.kickerDark}>NILAI {active?.group.toUpperCase()}</span>
                <p className={css.stageVotes}>{audience + bodVotes} / {audienceTotal + bodTotal}</p>
                <p className={css.bodyDark}>foto muncul, satu untuk tiap orang yang sudah menilai</p>
              </>
            ) : screenMode === "selesai" ? (
              <>
                <span className={css.kickerDark}>SUDAH TAMPIL</span>
                <p className={css.stageBig}>{active?.group}, terima kasih</p>
              </>
            ) : (
              <p className={css.stageBig}>{KARAOKE_NAME}</p>
            )}
          </section>
        </Fold>

        {view.canReset && (
          <section className={css.card}>
            <h2 className={css.heading}>Uji coba</h2>
            <p className={css.body}>Kembalikan Karaoke ke awal supaya bisa diuji lagi. Tombol ini hanya ada selama mode uji atau latihan.</p>
            <Button block variant="danger-outline" icon={<RotateCcw />} disabled={busy} onClick={() => setResetting(true)}>Reset Karaoke</Button>
          </section>
        )}
      </div>
    </ScreenContent>

    {(active && step !== "done" || nextStep) && (
      <ActionBar className={css.bar} row={step === "vote"}>
        {!active ? callNext : step === "vote" ? <>
          {main("Jeda", () => void run({ action: "pause" }), "secondary")}
          {main("Tutup penilaian", () => setClosing(true))}
        </> : step === "idle" && !scored ? main(`${active.group} selesai tampil`, () => void run({ action: "finish" }))
          : step === "idle" ? main(`${paused ? "Lanjutkan" : "Buka"} penilaian ${active.group}`, () => void run({ action: "vote_open" }))
          : nextStep}
      </ActionBar>
    )}

    <ConfirmDialog open={closing && step === "vote"} title={`Tutup penilaian ${active?.group ?? ""}?`} confirmLabel="Tutup penilaian" onCancel={() => setClosing(false)}
      body={`${bodVotes < bodTotal ? `Juri BOD baru ${bodVotes} dari ${bodTotal}. ` : ""}${audience < audienceTotal ? `${audienceTotal - audience} penonton belum menilai. ` : ""}Sesudah ditutup, kelompok ini tidak bisa dinilai lagi.`}
      onConfirm={() => { setClosing(false); void run({ action: "finish" }); }} />

    <ConfirmDialog open={asking && again} title="Putar ulang roda?" confirmLabel="Putar ulang" onCancel={() => setAsking(false)}
      body="Roda mengumumkan urutan yang sama sekali lagi, di layar panggung dan di HP ini." onConfirm={() => { setAsking(false); void run({ action: "spin" }); }} />

    <ConfirmDialog open={resetting && !!view.canReset} tone="danger" icon={RotateCcw} title="Reset Karaoke?" confirmLabel="Reset Karaoke" onCancel={() => setResetting(false)}
      body={`${savedVotes ? `${savedVotes} nilai yang sudah masuk dihapus dan tidak bisa dikembalikan.` : "Belum ada nilai yang tersimpan."} Semua kelompok kembali menunggu${hasSecond ? ", putaran kedua dihapus" : ""}, urutannya tertutup lagi untuk peserta, dan layar TV kembali ke awal. Urutan dan kriteria tidak berubah.`}
      onConfirm={() => { setResetting(false); void run({ action: "reset" }, "Karaoke kembali ke awal"); }} />

    <ConfirmDialog open={drawing} title="Acak urutan?" confirmLabel="Acak urutan" onCancel={() => setDrawing(false)}
      body="Semua kelompok mendapat urutan baru, dan urutan sekarang hilang. Tidak ada yang berubah di layar TV atau HP peserta."
      onConfirm={() => { setDrawing(false); void run({ action: "shuffle" }, "Urutan tampil diacak"); }} />

    <ConfirmDialog open={!!removing} tone="danger" icon={Trash2} title={`Hapus penampilan ${removing?.group ?? ""}?`} confirmLabel="Hapus penampilan" onCancel={() => setRemoving(null)}
      body="Kelompok ini keluar dari urutan tampil. Bisa ditambahkan lagi, di urutan paling akhir."
      onConfirm={() => { const id = removing?.id; setRemoving(null); if (id) void run({ action: "turn_delete", id }, "Penampilan dihapus"); }} />

    <Sheet open={adding} onClose={() => setAdding(false)} locked={busy} title="Tambah kelompok">
      <div className={css.stack}>
        <p className={css.body}>Kelompok yang dipilih masuk di urutan paling akhir.</p>
        <div className={css.rowWrap} role="group" aria-label="Kelompok">
          {view.groups.map(group => <FilterChip key={group.id} selected={false} disabled={busy} onClick={() => void run({ action: "turn_add", groupId: group.id }, `${group.name} ditambahkan`).then(ok => { if (ok) setAdding(false); })}>{group.name}</FilterChip>)}
        </div>
      </div>
    </Sheet>
  </>;
}
