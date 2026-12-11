"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LoaderCircle } from "lucide-react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { upApi } from "@/lib/routes";
import { wallPhase, type AlbumNames, type WallFeed } from "@/lib/up/album";
import { countWords } from "@/lib/up/words";
import { GoldMark, GoldRule, NightSky } from "./Ornament";
import { PhotoShow } from "./PhotoShow";
import { albumSource, demoSource } from "./source";
import { Footer, WishingCorner, type WishHeading } from "./WishingCorner";
import { WishCloud } from "./WishCloud";
import { WishingWall } from "./WishingWall";
import css from "./wishing.module.css";

/* The Wishing Corner and Wall with their source made once on the page: an album on the server, or the prototype's browser. */

export function AlbumCorner({ slug, heading, names, words = null, feedback = false }: { slug: string; heading: WishHeading; names: AlbumNames; words?: number | null; feedback?: boolean }) {
  // The phone shows only how many wishes are lit: every 20 seconds is plenty.
  const source = useMemo(() => albumSource(slug, 20_000), [slug]);
  return <WishingCorner source={source} heading={heading} names={names} words={words} feedback={feedback} />;
}
/**
 * The album's wall (10 Dec 2026): until the album's wishes time it plays the field photos (PhotoShow), then the wishes. The
 * plan is asked every 15 seconds while photos play (new field photos join), and the switch happens on the minute by the clock.
 */
export function AlbumWall({ slug, heading, qr, address }: { slug: string; heading: WishHeading; qr: string; address: string }) {
  const source = useMemo(() => albumSource(slug), [slug]);
  const [plan, setPlan] = useState<Pick<WallFeed, "phase" | "wishesAt" | "photos" | "sign" | "photoUpload" | "gallery"> | null>(null);
  const [, tick] = useState(0);
  const playing = plan?.phase === "photos";
  useEffect(() => {
    let stopped = false;
    let timer = 0;
    const load = async () => {
      try {
        const feed = (await adminRequest<WallFeed>(upApi.wall(slug))).data!;
        if (stopped) return;
        setPlan({ phase: feed.phase ?? "wishes", wishesAt: feed.wishesAt ?? null, photos: feed.photos ?? [], sign: feed.sign ?? null, photoUpload: feed.photoUpload ?? null, gallery: !!feed.gallery });
        if (feed.phase === "photos") timer = window.setTimeout(load, 15_000);
      } catch { if (!stopped) timer = window.setTimeout(load, 15_000); }
    };
    void load();
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [slug]);
  // The clock turns the wall at the wishes time even between two asks.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => tick(count => count + 1), 5000);
    return () => window.clearInterval(timer);
  }, [playing]);
  if (!plan) return <main className={css.wall}><NightSky /></main>;
  if (plan.gallery) return <PhotoShow gallery photos={plan.photos ?? []} sign={plan.sign ?? null} wishesAt={null} heading={heading} qr={qr} />;
  if (playing && wallPhase(plan.wishesAt) === "photos") return <PhotoShow photos={plan.photos ?? []} sign={plan.sign ?? null} wishesAt={plan.wishesAt ?? null} heading={heading} qr={qr} photoUpload={plan.photoUpload ?? null} />;
  return <WishingWall source={source} heading={heading} qr={qr} address={address} />;
}
export function DemoCorner({ words = null, feedback = false }: { words?: number | null; feedback?: boolean }) {
  const source = useMemo(() => demoSource(), []);
  return <WishingCorner source={source} words={words} feedback={feedback} />;
}
export function DemoWall({ qr, address }: { qr: string; address: string }) {
  const source = useMemo(() => demoSource(), []);
  return <WishingWall source={source} qr={qr} address={address} />;
}

/** An album with a PIN asks for it once; right, and this browser may send for twelve hours. */
export function PinGate({ slug, heading }: { slug: string; heading: WishHeading }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const id = useId();
  const submit = async () => {
    if (!/^\d{4,8}$/.test(pin)) { setProblem("PIN 4 sampai 8 angka."); return; }
    setBusy(true); setProblem("");
    try { await adminRequest(upApi.pin(slug), { method: "POST", body: JSON.stringify({ pin }) }); router.refresh(); }
    catch (cause) { setProblem(errorMessage(cause)); setBusy(false); }
  };
  return <main className={css.phone}>
    <NightSky />
    <header className={css.phoneHead}>
      <GoldMark className={css.phoneMark} />
      <p className={css.brand}>Werkudara Group</p>
      <h1 className={css.phoneTitle}>{heading.title}</h1>
      {heading.tagline && <p className={css.script}>{heading.tagline}</p>}
      <GoldRule />
      <p className={css.phoneLead}>Masukkan PIN dari panitia untuk mulai mengirim.</p>
    </header>
    <form className={css.form} onSubmit={event => { event.preventDefault(); void submit(); }} noValidate>
      <label className={css.field} htmlFor={id}>
        <span className={css.label}>PIN</span>
        <input id={id} value={pin} inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="4 sampai 8 angka"
          onChange={event => setPin(event.target.value.replace(/\D/g, ""))} />
      </label>
      {problem && <p className={css.problem} role="alert">{problem}</p>}
      <button type="submit" className={css.send} disabled={busy}>
        {busy ? <LoaderCircle size={20} className={css.spin} aria-hidden /> : <KeyRound size={20} aria-hidden />}Masuk
      </button>
    </form>
    <Footer />
  </main>;
}

/** An album that takes nothing now (closed, full) or does not exist on this screen: said plainly, in the album's look. */
export function AlbumClosed({ heading, message }: { heading: WishHeading; message: string }) {
  return <main className={css.phone}>
    <NightSky />
    <header className={css.phoneHead}>
      <GoldMark className={css.phoneMark} />
      <p className={css.brand}>Werkudara Group</p>
      <h1 className={css.phoneTitle}>{heading.title}</h1>
      {heading.tagline && <p className={css.script}>{heading.tagline}</p>}
      <GoldRule />
      <p className={css.phoneLead}>{message} Terima kasih sudah ikut berbagi.</p>
    </header>
    <Footer />
  </main>;
}

/** Prototype (11 Dec 2026): the wall's cloud slide alone, from the wishes in this browser. */
export function DemoCloud() {
  const source = useMemo(() => demoSource(), []);
  const [wishes, setWishes] = useState<string[]>([]);
  useEffect(() => source.watch(list => setWishes(list.map(wish => wish.message))), [source]);
  const words = useMemo(() => countWords(wishes, 90), [wishes]);
  return <main className={`${css.wall} ${css.wallCloud}`}>
    <NightSky />
    <section className={css.cloudScreen}>{words.length ? <WishCloud words={words} wishes={wishes.length} /> : null}</section>
  </main>;
}
