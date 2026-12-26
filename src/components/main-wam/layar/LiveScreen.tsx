"use client";

import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, GroupBadge, Pill, ProgressBar } from "@/components/main-wam/ui";
import { countdownText, layarBattle, LAYAR_TITLES, nextBattle, wibClock, type LayarPhoto, type LayarTeam, type LayarView } from "@/lib/main-wam/layar";
import css from "../game/game.module.css";
import { endOf } from "./LayarTv";
import live from "./live.module.css";
import { PHONE_POLL_MS, useLayar, useSecondsLeft } from "./useLayar";

type Head = { pill: string; on: boolean; title: string; text: string; count?: { value: number; of: string; total: number } };

function headOf(view: LayarView): Head {
  switch (view.game) {
    case "guess-the-spot": {
      const done = view.teams.reduce((sum, team) => sum + team.done, 0), total = view.teams.reduce((sum, team) => sum + team.total, 0);
      return { pill: view.phase === "jalan" ? "Langsung" : view.phase === "belum" ? "Belum dibuka" : "Selesai", on: view.phase === "jalan", title: view.title || "Sesi belum disiapkan", text: `${view.levelsDone} tingkat sudah dijawab semua kelompok.`, count: { value: done, of: `dari ${total} orang sudah ikut main`, total } };
    }
    case "night-bingo":
      return { pill: view.phase === "jalan" ? "Langsung" : view.phase === "belum" ? `Mulai ${wibClock(view.startsAt)}` : "Selesai", on: view.phase === "jalan", title: "Kotak sah semua kelompok", text: `${view.waiting} foto sedang diperiksa panitia.`, count: { value: view.done, of: `dari ${view.total} kotak`, total: view.total } };
    case "wahana":
      return { pill: "Langsung", on: true, title: "Wahana sah semua kelompok", text: `${view.waiting} foto sedang diperiksa panitia.`, count: { value: view.done, of: "wahana", total: 0 } };
    case "vote": {
      const pill = { kosong: "Belum mulai", siap: "Segera dibuka", buka: "Langsung", tutup: "Ditutup", hasil: "Hasil" }[view.stage];
      if (view.stage === "kosong") return { pill, on: false, title: "Belum ada vote", text: "Vote dibuka panitia saat acaranya tiba." };
      return { pill, on: view.stage === "buka", title: view.title, text: view.stage === "tutup" ? "Tiga juara tampil di sini saat diumumkan." : view.description, count: view.stage === "siap" ? undefined : { value: view.voters, of: `dari ${view.total} pemilih`, total: view.total } };
    }
    case "karaoke": {
      const battle = layarBattle(view);
      const next = nextBattle(view);
      if (view.mode === "vote" && battle && view.voting) {
        const { audience, audienceTotal, bod, bodTotal } = view.counts;
        return { pill: "Vote dibuka", on: true, title: `Nilai ${(view.voting === "a" ? battle.a : battle.b).name}`, text: bodTotal ? `Juri BOD: ${bod} dari ${bodTotal} sudah menilai.` : "", count: { value: audience, of: `dari ${audienceTotal} penonton sudah menilai`, total: audienceTotal } };
      }
      const upcoming = next ? `Berikutnya pukul ${next.time}: ${next.a.name} melawan ${next.b.name}.` : "";
      if (battle?.status === "selesai") return { pill: "Selesai", on: false, title: `${battle.a.name} dan ${battle.b.name} sudah tampil`, text: upcoming || "Semua battle sudah tampil." };
      if (!battle) return { pill: "Menunggu", on: false, title: "Karaoke Battle", text: "Jadwal battle belum diatur panitia." };
      return { pill: battle.status === "berlangsung" ? "Sedang tampil" : "Menunggu", on: battle.status === "berlangsung", title: `${battle.a.name} melawan ${battle.b.name}`, text: `Battle ${battle.order} dari ${view.battles.length}, pukul ${battle.time}.` };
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

/** The participants' live view of a game: the big screen's own numbers, laid out for a phone. */
export function LiveScreen({ initial, feedUrl }: { initial: LayarView; feedUrl: string | null }) {
  const { view, stale, clock } = useLayar(initial, feedUrl, PHONE_POLL_MS);
  const left = useSecondsLeft(endOf(view), view.now, clock);
  const head = headOf(view);
  return (
    <ScreenContent>
      <div className={css.stack}>
        {stale && <Banner tone="warning">Sambungan terputus. Angka terakhir tetap tampil sampai tersambung lagi.</Banner>}
        <section className={`${css.card} ${css.cardDark}`} aria-live="polite">
          <div className={css.row}>
            <span className={css.bodyDark}>{LAYAR_TITLES[view.game]}</span>
            <Pill tone="onmedia">{head.pill}</Pill>
          </div>
          <h2 className={css.heading}>{head.title}</h2>
          {head.count && (
            <>
              <p className={live.count}><b>{head.count.value}</b> {head.count.of}</p>
              {head.count.total > 0 && <div className={live.meter} aria-hidden="true"><i style={{ width: `${Math.min(100, (head.count.value / head.count.total) * 100)}%` }} /></div>}
            </>
          )}
          {left !== null && <p className={css.bodyDark}>Sisa waktu <b className={live.time}>{countdownText(left)}</b></p>}
          {head.text && <p className={css.bodyDark}>{head.text}</p>}
          {view.sample && <div><Pill tone="onmedia">Data contoh</Pill></div>}
        </section>

        {view.game === "guess-the-spot" && view.teams.length > 0 && <Teams title="Ikut main per kelompok" teams={view.teams} />}
        {view.game === "vote" && view.stage === "buka" && <Teams title="Sudah memilih per tim" teams={view.teams} />}
        {view.game === "vote" && view.stage === "hasil" && (
          <section className={css.card}>
            {view.winners.map((id, i) => {
              const option = view.options.find(item => item.id === id);
              return option && <div key={id} className={css.row}><span className={i === 0 ? css.title : css.heading}>{option.name}</span><Pill tone={i === 0 ? "primary" : "neutral"}>Juara {i + 1}</Pill></div>;
            })}
          </section>
        )}
        {view.game === "karaoke" && view.battles.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Jadwal battle</h2>
            {view.battles.map(battle => (
              <div key={battle.id} className={css.row}>
                <p className={css.body}><b>{battle.time}</b> {battle.a.name} melawan {battle.b.name}</p>
                <Pill tone={battle.status === "berlangsung" ? "active" : battle.status === "selesai" ? "success" : "neutral"}>{battle.status === "berlangsung" ? "Sedang tampil" : battle.status === "selesai" ? "Selesai" : "Menunggu"}</Pill>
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
