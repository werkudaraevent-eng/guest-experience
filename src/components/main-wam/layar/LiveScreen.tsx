"use client";

import { Tv } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, EmptyState, GroupBadge, Pill, ProgressBar } from "@/components/main-wam/ui";
import { FAVORIT_NAME, favoritNames, isScoredRound, isWholePodium, placeText } from "@/lib/main-wam/karaoke";
import { countdownText, LAYAR_TITLES, layarTurn, listedTurns, nextText, ORDER_CLOSED, wibClock, type LayarGame, type LayarPhoto, type LayarTeam, type LayarView } from "@/lib/main-wam/layar";
import { mainWamPath } from "@/lib/routes";
import { GTS_COUNTDOWN_SEC } from "@/lib/main-wam/gts-clue";
import css from "../game/game.module.css";
import { PodiumCard } from "../game/karaoke/PodiumCard";
import { endOf } from "./LayarTv";
import live from "./live.module.css";
import { KARAOKE_PHONE_POLL_MS, PHONE_POLL_MS, useLayar, useSecondsLeft } from "./useLayar";
import { VoterFaces } from "./VoterFaces";

type Head = { pill: string; on: boolean; title: string; text: string; count?: { value: number; of: string; total: number } };

function headOf(view: LayarView): Head {
  switch (view.game) {
    case "guess-the-spot": {
      const done = view.teams.reduce((sum, team) => sum + team.done, 0), total = view.teams.reduce((sum, team) => sum + team.total, 0);
      return { pill: view.phase === "jalan" ? "Langsung" : view.phase === "belum" ? "Belum dibuka" : "Selesai", on: view.phase === "jalan", title: view.title || "Sesi belum disiapkan", text: view.person ? `${view.levelsDone} kali rekan sudah ditebak oleh semua kelompok.` : `${view.levelsDone} tingkat sudah dijawab semua kelompok.`, count: { value: done, of: `dari ${total} orang sudah ikut main`, total } };
    }
    case "night-bingo":
      return { pill: view.phase === "jalan" ? "Langsung" : view.phase === "belum" ? `Mulai ${wibClock(view.startsAt)}` : "Selesai", on: view.phase === "jalan", title: "Kotak sah semua kelompok", text: `${view.waiting} foto sedang diperiksa panitia.`, count: { value: view.done, of: `dari ${view.total} kotak`, total: view.total } };
    case "wahana":
      return { pill: view.phase === "belum" && view.startsAt ? `Mulai ${wibClock(view.startsAt)}` : view.phase === "selesai" ? "Selesai" : "Langsung", on: view.phase === null || view.phase === "jalan", title: "Wahana sah semua kelompok", text: `${view.waiting} foto sedang diperiksa panitia.`, count: { value: view.done, of: "wahana", total: 0 } };
    case "vote": {
      const pill = { kosong: "Belum mulai", siap: "Segera dibuka", buka: "Langsung", tutup: "Ditutup", hasil: "Hasil" }[view.stage];
      if (view.stage === "kosong") return { pill, on: false, title: "Belum ada vote", text: "Vote dibuka panitia saat acaranya tiba." };
      const active = view.options.find(option => option.id === view.activeId);
      const text = view.stage === "tutup" ? "Tiga juara tampil di sini saat diumumkan." : active ? `Sekarang menilai ${active.name}.` : view.stage === "buka" && view.turns ? "Menunggu giliran berikutnya." : view.description;
      const count = view.judges === "bod" || view.judges === "juri" ? { value: view.bod.done, of: `dari ${view.bod.total} juri ${view.judges === "bod" ? "BOD" : "COE dan BOD"} sudah menilai`, total: view.bod.total } : { value: view.voters, of: `dari ${view.total} pemilih`, total: view.total };
      return { pill, on: view.stage === "buka", title: view.title, text, count: view.stage === "siap" || (view.stage === "buka" && view.turns && !active) ? undefined : count };
    }
    case "karaoke": {
      if (view.podium) return { pill: "Podium", on: true, title: isWholePodium(view.podium) ? `Selamat, ${view.podium.rows.filter(row => row.rank === 1).map(row => row.name).join(" dan ")}` : "Siapa juaranya?", text: "" };
      if (view.favorit?.phase === "buka") return { pill: "Vote dibuka", on: true, title: "Siapa favoritmu?", text: "Pilih di layar game Karaoke.", count: { value: view.voters.length, of: `dari ${Math.max(view.total, view.voters.length)} sudah memilih`, total: Math.max(view.total, view.voters.length) } };
      if (view.favorit) return { pill: view.favorit.winners.length ? "Diumumkan" : "Ditutup", on: false, title: view.favorit.winners.length ? `${FAVORIT_NAME}: ${favoritNames(view.favorit.winners)}` : "Siapa favoritnya?", text: view.favorit.winners.length ? "" : "Pemenangnya diumumkan di layar panggung." };
      if (view.order === "roda") return { pill: "Memutar roda", on: true, title: "Siapa tampil dulu?", text: "Roda sedang mengumumkan urutan di layar panggung." };
      const turn = layarTurn(view);
      if (!turn?.team) return { pill: "Menunggu", on: false, title: LAYAR_TITLES.karaoke, text: !view.turns.length ? "Urutan tampil belum diatur panitia." : view.order === "tertutup" ? ORDER_CLOSED : nextText(view).replace("Berikutnya", "Tampil pertama") };
      const { name } = turn.team;
      if (view.mode === "vote" && view.voting) {
        const voted = view.voters.length, total = Math.max(view.total, voted);
        return { pill: "Penilaian dibuka", on: true, title: `Nilai ${name}`, text: "", count: { value: voted, of: `dari ${total} sudah menilai`, total } };
      }
      if (turn.status === "selesai") return { pill: "Selesai", on: false, title: `${name} sudah tampil`, text: nextText(view) };
      const on = turn.status === "berlangsung" || (view.mode === "tampil" && turn.id === view.activeId);
      return { pill: on ? "Giliran tampil" : "Menunggu", on, title: name, text: `${placeText(view.turns, turn.id)}.${isScoredRound(turn.round) ? "" : " Tanpa penilaian."}` };
    }
  }
}

function Teams({ title, teams }: { title: string; teams: LayarTeam[] }) {
  return (
    <section className={css.card}>
      <h2 className={css.heading}>{title}</h2>
      {teams.map(team => (
        <div key={team.number} className={live.team}>
          <GroupBadge number={team.number} size="s" label={`Kelompok ${team.number} ${team.name}`} />
          <ProgressBar className={live.bar} thin label={team.name} value={team.done} max={team.total} valueText={`${team.done} dari ${team.total}`} />
        </div>
      ))}
    </section>
  );
}

function Photos({ photos, empty }: { photos: LayarPhoto[]; empty: string }) {
  return (
    <section className={css.card}>
      <h2 className={css.heading}>Foto sah terbaru</h2>
      {!photos.length && <p className={css.body}>{empty}</p>}
      {photos.map(photo => (
        <figure key={photo.id} className={live.photo}>
          {/* A private photo behind a short-lived storage address: a plain <img>. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={`${photo.title}${photo.team ? `, ${photo.team.name}` : ""}`} decoding="async" />
          <figcaption><b>{photo.title}</b>{photo.team && <span>{photo.team.name}</span>}</figcaption>
        </figure>
      ))}
    </section>
  );
}

/** Lihat live while the panitia keeps it off: from an old link, or switched off while watching. */
export function LiveClosed({ game }: { game: LayarGame }) {
  return <ScreenContent><EmptyState icon={<Tv />} title="Lihat live sedang ditutup" action={<Button href={mainWamPath.game(game)}>Kembali ke game</Button>}>{`Panitia belum membuka Lihat live untuk ${LAYAR_TITLES[game]}.`}</EmptyState></ScreenContent>;
}

/** The participants' live view of a game: the big screen's own numbers, laid out for a phone. */
export function LiveScreen({ initial, feedUrl }: { initial: LayarView; feedUrl: string | null }) {
  const { view, stale, closed, clock } = useLayar(initial, feedUrl, initial.game === "karaoke" ? KARAOKE_PHONE_POLL_MS : PHONE_POLL_MS);
  const left = useSecondsLeft(endOf(view), view.now, clock);
  const head = headOf(view);
  if (closed) return <LiveClosed game={view.game} />;
  return (
    <ScreenContent>
      <div className={css.stack}>
        {stale && <Banner tone="warning">Sambungan terputus. Angka terakhir tetap tampil sampai tersambung lagi.</Banner>}
        <section className={live.head} aria-live="polite">
          <div className={css.row}>
            <p>{LAYAR_TITLES[view.game]}</p>
            <Pill tone="onmedia">{head.pill}</Pill>
          </div>
          <h2 className={live.title}>{head.title}</h2>
          {head.count && (
            <>
              <p className={live.count}><b>{head.count.value}</b> {head.count.of}</p>
              {head.count.total > 0 && <div className={live.meter} aria-hidden="true"><i style={{ width: `${Math.min(100, (head.count.value / head.count.total) * 100)}%` }} /></div>}
            </>
          )}
          {left !== null && (view.game !== "guess-the-spot" || left <= GTS_COUNTDOWN_SEC) && <p>Sisa waktu <b className={live.time}>{countdownText(left)}</b></p>}
          {head.text && <p>{head.text}</p>}
          {view.sample && <div><Pill tone="onmedia">Data contoh</Pill></div>}
        </section>

        {view.game === "guess-the-spot" && view.teams.length > 0 && <Teams title="Ikut main per kelompok" teams={view.teams} />}
        {view.game === "vote" && view.stage === "buka" && view.teams.length > 0 && (!view.turns || view.activeId) && <Teams title="Sudah memilih per tim" teams={view.teams} />}
        {view.game === "vote" && view.stage === "hasil" && (
          <section className={css.card}>
            {view.winners.map((id, i) => {
              const option = view.options.find(item => item.id === id);
              return option && <div key={id} className={css.row}><span className={i === 0 ? css.title : css.heading}>{option.name}</span><Pill tone={i === 0 ? "primary" : "neutral"}>Juara {i + 1}</Pill></div>;
            })}
          </section>
        )}
        {view.game === "karaoke" && view.mode === "vote" && view.voting && (
          <section className={css.card}>
            <h2 className={css.heading}>Yang sudah menilai</h2>
            <VoterFaces className={live.voters} voters={view.voters} total={view.total} />
          </section>
        )}
        {view.game === "karaoke" && view.podium && <PodiumCard podium={view.podium} />}
        {view.game === "karaoke" && !view.podium && view.order === "terbuka" && view.turns.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Urutan tampil{(listedTurns(view)[0]?.round ?? 1) > 1 ? " putaran kedua" : ""}</h2>
            {listedTurns(view).map(turn => (
              <div key={turn.id} className={css.row}>
                <p className={css.body}><b>{turn.place}</b> · {turn.team?.name}</p>
                <Pill tone={turn.status === "berlangsung" ? "active" : turn.status === "selesai" ? "success" : "neutral"}>{turn.status === "berlangsung" ? "Sedang tampil" : turn.status === "selesai" ? "Selesai" : "Menunggu"}</Pill>
              </div>
            ))}
          </section>
        )}
        {view.game === "wahana" && view.riding.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Slot dipegang sekarang</h2>
            {view.riding.map(ride => <div key={ride.id} className={css.row}><p className={css.body}><b>{ride.name}</b></p><span className={css.body}>{ride.people} orang</span></div>)}
          </section>
        )}
        {view.game === "night-bingo" && <Photos photos={view.photos} empty="Foto pertama yang sah tampil di sini." />}
        {view.game === "wahana" && <Photos photos={view.photos} empty="Foto wahana pertama yang sah tampil di sini." />}
      </div>
    </ScreenContent>
  );
}
