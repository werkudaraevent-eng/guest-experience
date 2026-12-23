"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { shareLines, shareTitle, wrappedKg, wrappedNumber, type WrappedData } from "@/lib/main-wam/wrapped";
import { mainWamPath } from "@/lib/routes";
import { WRAPPED_DOOR, WRAPPED_WORDMARK } from "./BerandaWrappedCard";
import { canShareNatively, drawShareCard, saveShareCard, shareShareCard } from "./shareImage";
import css from "./wrapped.module.css";

/*
 * WAM 2026 Wrapped v2 (prototype dc/wrapped.html, owner 23 Dec 2026: built as designed, revised later). Full-screen
 * story on the KV's dark night: Pembuka, Kehadiran, Momen, Tim dan poin, Penutup (the BOD's video), Kartu bagikan 9:16.
 * A tap on the left third goes back, elsewhere forward; arrow keys and two buttons for the keyboard do the same.
 * A part without data says so plainly: no number is made up.
 */

const noChange = () => () => {};
const SLIDES = ["pembuka", "kehadiran", "momen", "tim", "penutup", "bagikan"] as const;
type Slide = (typeof SLIDES)[number];

/* eslint-disable @next/next/no-img-element -- fixed KV pictures from public/ and a short-lived storage address, drawn as is */
const Mark = ({ className, alt = "Werkudara Annual Meeting 2026, Shaping Tomorrow" }: { className: string; alt?: string }) => (
  <img className={className} src={WRAPPED_WORDMARK} alt={alt} width={1200} height={373} decoding="async" />
);
const Door = ({ className }: { className: string }) => <img className={className} src={WRAPPED_DOOR} alt="" width={1014} height={716} decoding="async" />;

function Opening({ name }: { name: string }) {
  return <div className={`${css.slide} ${css.open}`}>
    <Mark className={css.mark} />
    <Door className={css.door} />
    <span className={`${css.kick} ${css.center}`}>WAM 2026 Wrapped</span>
    <h1 className={css.h}>Halo, {name}</h1>
    <p className={css.p}>Pintu ke 2027 sudah kamu lewati. Ini cerita empat harimu.</p>
    <p className={css.tap} aria-hidden>Ketuk untuk lanjut</p>
  </div>;
}

function Empty({ kick, title, text }: { kick: string; title: string; text: string }) {
  return <div className={css.empty}>
    <span className={css.kick}>{kick}</span>
    <h1 className={css.h}>{title}</h1>
    <p className={css.p}>{text}</p>
  </div>;
}

function Attendance({ data }: { data: WrappedData["attendance"] }) {
  if (!data) return <div className={`${css.slide} ${css.attend}`}>
    <Empty kick="Kehadiran" title="Kehadiranmu belum tercatat" text="Belum ada catatan absen sesi untukmu." />
    <p className={css.tap} aria-hidden>Ketuk untuk lanjut</p>
  </div>;
  const chips = [["Sesi pertama", data.first], ["Paling seru", data.lively], ["Sesi terakhir", data.last]].filter((chip): chip is [string, string] => Boolean(chip[1]));
  return <div className={`${css.slide} ${css.attend}`}>
    <span className={css.big}>{data.attended}</span>
    <h1 className={css.h}>dari {data.total} sesi kamu hadiri</h1>
    <ul className={css.chips} role="list">
      {chips.map(([label, value]) => <li key={label} className={css.chip}>{label}<b>{value}</b></li>)}
    </ul>
    <p className={css.tap} aria-hidden>Ketuk untuk lanjut</p>
  </div>;
}

function Moments({ data }: { data: WrappedData["momen"] }) {
  if (!data) return <div className={css.slide}><Empty kick="Momenmu" title="Momenmu belum terbaca" text="Data Momen untukmu belum ada." /></div>;
  const { top } = data;
  const caption = top ? ["Reaksi terbanyak", top.session, `${wrappedNumber(top.reactions)} reaksi`].filter(Boolean).join(" · ") : null;
  const tagged = data.tagged > 0 ? `kamu ditandai di ${wrappedNumber(data.tagged)} foto teman.` : "belum ada foto teman yang menandaimu.";
  return <div className={css.slide}>
    <span className={`${css.kick} ${css.top}`}>Momenmu</span>
    {top && <figure className={css.photo}>
      {top.src ? <img src={top.src} alt="Foto Momen dengan reaksi terbanyak" decoding="async" /> : <Door className={css.photoDoor} />}
      <figcaption className={css.cap}>{caption}</figcaption>
    </figure>}
    {data.uploaded > 0
      ? <div className={css.count}><span className={css.num}>{wrappedNumber(data.uploaded)}</span><p className={css.p}>foto kamu unggah, dan {tagged}</p></div>
      : <div className={css.empty}><h1 className={css.h}>Kamu belum mengunggah foto</h1><p className={css.p}>Di Momen, {tagged}</p></div>}
  </div>;
}

const Stat = ({ label, value }: { label: string; value: string | null }) => (
  <div><small>{label}</small>{value === null ? <b data-none="">Belum ada</b> : <b>{value}</b>}</div>
);

function Team({ data }: { data: WrappedData["team"] }) {
  if (!data) return <div className={css.slide}><Empty kick="Timmu" title="Data tim belum ada" text="Klasemen, poin, dan jejak karbonmu belum tercatat." /></div>;
  const sentence = !data.name
    ? "Kamu belum masuk kelompok."
    : data.rank
      ? `${data.mates > 0 ? `Bersama ${data.mates} rekan setim, kamu` : "Kamu"} menutup WAM di peringkat ${data.rank} Klasemen.`
      : "Klasemen kelompok belum dihitung.";
  return <div className={css.slide}>
    <div className={css.team}>
      <span className={css.kick}>Timmu</span>
      {data.rank && <span className={css.rank} aria-label={`Peringkat ${data.rank}`}>#{data.rank}</span>}
      {data.name && <b className={css.teamName}>{data.name}</b>}
    </div>
    <p className={css.p}>{sentence}</p>
    <div className={css.stats}>
      <Stat label="Poin pribadi" value={data.points === null ? null : wrappedNumber(data.points)} />
      <Stat label="Misi selesai" value={data.missions === null ? null : wrappedNumber(data.missions)} />
      <Stat label="Jejak karbonmu" value={data.carbonKg === null ? null : wrappedKg(data.carbonKg)} />
      <Stat label="Rata-rata semua" value={data.carbonAverageKg === null ? null : wrappedKg(data.carbonAverageKg)} />
    </div>
  </div>;
}

function Closing({ video }: { video: WrappedData["video"] }) {
  return <div className={`${css.slide} ${css.close5}`}>
    <span className={`${css.kick} ${css.top}`}>Satu lagi</span>
    <div className={css.video}>
      {video
        ? <video src={video.src} poster={video.poster ?? undefined} controls playsInline preload="none" aria-label="Video pesan dari BOD" />
        : <><Door className={css.photoDoor} /><span className={css.soon}>Video segera hadir</span></>}
    </div>
    <h1 className={css.h}>Someone wants to say hi</h1>
    <p className={css.p}>{video ? "Pesan dari BOD untukmu." : "Pesan dari BOD untukmu sedang disiapkan. Buka Wrapped lagi nanti."}</p>
  </div>;
}

function ShareCard({ data }: { data: WrappedData }) {
  const ref = useRef<HTMLDivElement>(null);
  const image = useRef<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  // The share sheet exists only in the browser: none on the server render, then what the browser has.
  const native = useSyncExternalStore(noChange, canShareNatively, () => false);
  const lines = shareLines(data);

  async function picture(): Promise<Blob | null> {
    if (image.current) return image.current;
    if (!ref.current) return null;
    image.current = await drawShareCard(ref.current, data, { wordmark: WRAPPED_WORDMARK, door: WRAPPED_DOOR });
    return image.current;
  }

  async function save() {
    setBusy(true); setNote("");
    try {
      const blob = await picture();
      if (!blob) { setNote("Gambar belum bisa dibuat di peramban ini. Simpan tangkapan layar kartu ini."); return; }
      const outcome = await saveShareCard(blob);
      setNote(outcome === "dibatalkan" ? "" : "Gambar tersimpan.");
    } catch { setNote("Gambar belum tersimpan. Coba lagi."); } finally { setBusy(false); }
  }

  async function share() {
    setBusy(true); setNote("");
    try {
      const blob = await picture().catch(() => null);
      await shareShareCard(blob, `${shareTitle(data)} di WAM 2026, Shaping Tomorrow.`);
    } catch { setNote("Belum bisa membagikan. Coba Simpan gambar."); } finally { setBusy(false); }
  }

  return <div className={`${css.slide} ${css.shareSlide}`} data-share="">
    <div ref={ref} className={css.card916} role="img" aria-label={`Kartu WAM 2026 Wrapped: ${shareTitle(data)}${lines.length ? `, ${lines.map(line => `${line.label} ${line.value}`).join(", ")}` : ""}`}>
      <div className={css.band} />
      <div className={css.card916Body}>
        <Mark className={css.card916Mark} alt="" />
        <Door className={css.card916Door} />
        <div className={css.who}>{shareTitle(data)}</div>
        {lines.map(line => <div key={line.label} className={css.st}><span>{line.label}</span><b>{line.value}</b></div>)}
      </div>
      <div className={css.band} />
    </div>
    <div className={css.btns}>
      <button type="button" className={css.cta} onClick={save} disabled={busy}>Simpan gambar</button>
      {native && <button type="button" className={css.ghost} onClick={share} disabled={busy}>Bagikan</button>}
    </div>
    <p className={css.note} role="status">{note}</p>
  </div>;
}
/* eslint-enable @next/next/no-img-element */

export function WrappedScreen({ data, closeHref = mainWamPath.home }: { data: WrappedData; closeHref?: string }) {
  const [index, setIndex] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const slide: Slide = SLIDES[index];
  const go = useCallback((step: number) => setIndex(at => Math.min(SLIDES.length - 1, Math.max(0, at + step))), []);

  useEffect(() => { frame.current?.focus(); }, []);

  function onTap(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as Element).closest("a, button, video, [data-share]")) return;
    const box = event.currentTarget.getBoundingClientRect();
    go(box.width > 0 && event.clientX - box.left < box.width / 3 ? -1 : 1);
  }
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as Element).closest("button, a, video")) return;
    if (event.key === "ArrowRight" || event.key === " ") { event.preventDefault(); go(1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
  }

  let body: ReactNode;
  if (slide === "pembuka") body = <Opening name={data.name} />;
  else if (slide === "kehadiran") body = <Attendance data={data.attendance} />;
  else if (slide === "momen") body = <Moments data={data.momen} />;
  else if (slide === "tim") body = <Team data={data.team} />;
  else if (slide === "penutup") body = <Closing video={data.video} />;
  else body = <ShareCard data={data} />;

  return (
    <div className={css.story}>
      <div ref={frame} className={`${css.frame} ${slide === "bagikan" ? css.share : ""}`} tabIndex={-1} onKeyDown={onKey}
        role="region" aria-roledescription="cerita" aria-label="WAM 2026 Wrapped">
        <div className={css.prog} role="progressbar" aria-label="Bagian cerita" aria-valuemin={1} aria-valuemax={SLIDES.length} aria-valuenow={index + 1} aria-valuetext={`Bagian ${index + 1} dari ${SLIDES.length}`}>
          {SLIDES.map((key, at) => <span key={key} data-on={at <= index ? "" : undefined} />)}
        </div>
        <div className={css.bar}>
          <span>WAM 2026 Wrapped</span>
          <Link className={css.close} href={closeHref} aria-label="Tutup Wrapped"><X aria-hidden /></Link>
        </div>
        <button type="button" className={`${css.hidden} ${css.navButton}`} data-side="prev" onClick={() => go(-1)} disabled={index === 0}>Sebelumnya</button>
        <div className={css.stage} onClick={onTap} aria-live="polite">
          <div key={slide} className={css.host}>{body}</div>
        </div>
        <button type="button" className={`${css.hidden} ${css.navButton}`} data-side="next" onClick={() => go(1)} disabled={index === SLIDES.length - 1}>Berikutnya</button>
      </div>
    </div>
  );
}
