"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LoaderCircle } from "lucide-react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { upApi } from "@/lib/routes";
import type { AlbumNames } from "@/lib/up/album";
import { GoldMark, GoldRule, NightSky } from "./Ornament";
import { albumSource, demoSource } from "./source";
import { Footer, WishingCorner, type WishHeading } from "./WishingCorner";
import { WishingWall } from "./WishingWall";
import css from "./wishing.module.css";

/* The Wishing Corner and Wall with their source made once on the page: an album on the server, or the prototype's browser. */

export function AlbumCorner({ slug, heading, names }: { slug: string; heading: WishHeading; names: AlbumNames }) {
  // The phone shows only how many wishes are lit: every 20 seconds is plenty.
  const source = useMemo(() => albumSource(slug, 20_000), [slug]);
  return <WishingCorner source={source} heading={heading} names={names} />;
}
export function AlbumWall({ slug, heading, qr, address }: { slug: string; heading: WishHeading; qr: string; address: string }) {
  const source = useMemo(() => albumSource(slug), [slug]);
  return <WishingWall source={source} heading={heading} qr={qr} address={address} />;
}
export function DemoCorner() {
  const source = useMemo(() => demoSource(), []);
  return <WishingCorner source={source} />;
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
