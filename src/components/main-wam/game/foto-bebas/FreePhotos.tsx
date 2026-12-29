"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Send } from "lucide-react";
import { failText, mwRequest, MwRequestError } from "@/components/main-wam/peserta/request";
import { Banner, Button, Pill, ProgressBar, Sheet, TextField, useToast, type PillTone } from "@/components/main-wam/ui";
import { otherRides, type OtherRide } from "@/lib/main-wam/wahana-lain";
import { FREE_MAX, FREE_NAME_MAX, FREE_PLACE, FREE_POINTS, rideKey, type FreeStatus, type FreeView } from "@/lib/main-wam/foto-bebas";
import { dayTime, hhmm } from "@/lib/main-wam/peserta/format";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import { mainWamApi } from "@/lib/routes";
import { prepareWahanaPhoto, uploadWahanaPhoto, type WahanaTicket } from "../wahana/wahanaFoto";
import { useSessionClock } from "../dose/SessionTime";
import css from "../game.module.css";
import wcss from "../wahana/wahana.module.css";

const STATUS: Record<FreeStatus, { tone: PillTone; label: string }> = {
  sah: { tone: "success", label: `Sah, +${FREE_POINTS}` },
  ditinjau: { tone: "warning", label: "Ditinjau" },
  ditolak: { tone: "error", label: "Ditolak" },
};

/** While a photo waits: how often the panitia's decision is asked for. */
const POLL_MS = 30_000;

/** My kelompok's photos of rides outside the app's list; asks again only while one of them waits. */
export function useFreePhotos(initial: FreeView | null) {
  const [view, setView] = useState(initial);
  const venue = view?.venue, follows = !!view && !view.sample && view.photos.some(photo => photo.status === "ditinjau");
  const refresh = useCallback(() => {
    if (!venue || document.visibilityState !== "visible") return;
    mwRequest<FreeView | null>(mainWamApi.freePhotos(venue)).then(({ data }) => { if (data) setView(data); }).catch(() => undefined);
  }, [venue]);
  useEffect(() => {
    if (!follows) return;
    document.addEventListener("visibilitychange", refresh);
    const every = window.setInterval(refresh, POLL_MS);
    return () => { document.removeEventListener("visibilitychange", refresh); window.clearInterval(every); };
  }, [follows, refresh]);
  return { view, setView, refresh };
}

/** How many rides show before "Lihat semua". */
const FIRST = 6;

/** "Wahana lain": the place's attractions outside the app's own list (`listed`) with what they bring, one photo each, and what my kelompok already sent. */
export function FreePhotos({ view, listed, setView, refresh }: { view: FreeView; listed: readonly string[]; setView: (view: FreeView) => void; refresh: () => void }) {
  /** The sheet: closed, for a ride of the list, or for a name still to be typed. */
  const [open, setOpen] = useState<OtherRide | "tulis" | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const phase = useSessionClock(view.open)?.phase ?? "jalan";
  const used = view.photos.filter(photo => photo.status !== "ditolak").length;
  const full = used >= FREE_MAX;
  const canSend = view.ready && phase === "jalan" && !full;
  const taken = new Set(view.photos.filter(photo => photo.status !== "ditolak").map(photo => rideKey(photo.name)));
  const { open: rides, closed } = otherRides(view.venue, listed);
  const left = rides.filter(ride => !taken.has(rideKey(ride.name)));
  const shown = all ? left : left.slice(0, FIRST);
  const close = () => setOpen(null);

  return <section className={css.card} aria-labelledby="wahana-bebas">
    <div className={css.row}>
      <h2 id="wahana-bebas" className={css.heading}>Wahana lain di {FREE_PLACE[view.venue]}</h2>
      <Pill tone="neutral">{used}/{FREE_MAX} foto</Pill>
    </div>
    <p className={css.body}><b>+{FREE_POINTS} poin tim tiap wahana</b> yang fotonya disetujui panitia, paling banyak {FREE_MAX} wahana.</p>
    {view.open && phase === "belum" && <Banner tone="info">Dibuka {dayTime(view.open.startsAt)}.</Banner>}
    {view.open && phase === "selesai" && <Banner tone="info">Waktu mengirim foto habis pukul {hhmm(view.open.endsAt)}.</Banner>}
    {full && phase === "jalan" && <Banner tone="success">Kelompokmu sudah mengirim {FREE_MAX} foto.</Banner>}
    {!view.ready && <Banner tone="warning">Pengiriman foto belum tersedia. Hubungi panitia.</Banner>}
    {view.photos.length > 0 && <ul className={wcss.sent} aria-label="Foto yang sudah dikirim">
      {view.photos.map(photo => <li key={photo.id} className={css.row}>
        <span className={css.rideText}>
          <span className={css.rideName}>{photo.name}</span>
          <span className={css.rideMeta}>{photo.sender} · {hhmm(photo.at)}</span>
          {photo.status === "ditolak" && photo.note && <span className={css.rideMeta}>{photo.note}</span>}
        </span>
        <Pill tone={STATUS[photo.status].tone}>{STATUS[photo.status].label}</Pill>
      </li>)}
    </ul>}
    <ul className={wcss.sent} aria-label="Wahana yang bisa difoto">
      {shown.map(ride => <li key={ride.name}>
        <button type="button" className={wcss.other} disabled={!canSend} onClick={() => setOpen(ride)}>
          <span className={css.rideText}>
            <span className={css.rideName}>{ride.name}</span>
            <span className={css.rideMeta}>{ride.about}{ride.limit && ` ${ride.limit}.`}</span>
          </span>
          <b className={wcss.worth}>+{FREE_POINTS}</b>
        </button>
      </li>)}
    </ul>
    {left.length > FIRST && !all && <Button block variant="text" onClick={() => setAll(true)}>Lihat semua {left.length} wahana</Button>}
    {canSend && <Button block variant="secondary" icon={<Camera />} onClick={() => setOpen("tulis")}>Tidak ada di daftar? Tulis namanya</Button>}
    {closed.length > 0 && <p className={css.body}>Tidak dihitung: {[...new Set(closed.map(ride => ride.no))].map(no => `${closed.filter(ride => ride.no === no).map(ride => ride.name).join(", ")} (${no})`).join("; ")}.</p>}
    <Sheet open={!!open} onClose={close} locked={busy} title={open && open !== "tulis" ? open.name : "Kirim foto wahana lain"} subtitle={`${FREE_PLACE[view.venue]} · +${FREE_POINTS} poin tim`}>
      {open && <FreeForm view={view} ride={open === "tulis" ? null : open} onBusy={setBusy} onRefused={refresh} onSent={next => {
        setView(next);
        close();
        toast.show({ text: "Foto terkirim. Panitia akan memeriksanya.", tone: "success" });
      }} />}
    </Sheet>
  </section>;
}

type Step = { kind: "idle" } | { kind: "busy"; text: string; share: number | null } | { kind: "error"; text: string };

function FreeForm({ view, ride, onBusy, onSent, onRefused }: { view: FreeView; ride: OtherRide | null; onBusy: (busy: boolean) => void; onSent: (view: FreeView) => void; onRefused: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(ride?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const busy = step.kind === "busy";
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);
  useEffect(() => { onBusy(busy); }, [busy, onBusy]);

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    setStep({ kind: "busy", text: "Menyiapkan foto", share: null });
    try {
      const blob = await prepareWahanaPhoto(file);
      setPicked({ blob, url: URL.createObjectURL(blob) });
      setStep({ kind: "idle" });
    } catch (error) {
      setStep({ kind: "error", text: error instanceof Error && error.message ? error.message : failText(error) });
    }
  }

  async function send() {
    if (!picked) return;
    const typed = name.replace(/\s+/g, " ").trim();
    if (rideKey(typed).length < 3) { setNameError("Tulis nama wahananya."); return; }
    if (view.sample) {
      onSent({ ...view, photos: [{ id: `contoh-${view.photos.length + 1}`, name: typed, sender: "Kamu", status: "ditinjau", note: "", at: new Date().toISOString() }, ...view.photos] });
      return;
    }
    setStep({ kind: "busy", text: "Mengunggah 0%", share: 0 });
    try {
      const next = await uploadWahanaPhoto(picked.blob,
        async size => (await mwRequest<WahanaTicket>(mainWamApi.freePhotoStart(view.venue), { method: "POST", json: { name: typed, size } })).data,
        async body => (await mwRequest<FreeView | null>(mainWamApi.freePhotoConfirm(view.venue), { method: "POST", json: { ...body, name: typed } })).data,
        share => setStep({ kind: "busy", text: share < 1 ? `Mengunggah ${Math.round(share * 100)}%` : "Menyimpan", share }));
      setStep({ kind: "idle" });
      onSent(next ?? view);
    } catch (error) {
      setStep({ kind: "error", text: error instanceof MwRequestError || !(error instanceof Error) || !error.message ? failText(error) : error.message });
      if (error instanceof MwRequestError && error.status === 409) onRefused();
    }
  }

  return <div className={css.stack}>
    {ride ? <p className={css.body}>{ride.about}{ride.limit && ` ${ride.limit}.`}</p> : <TextField label="Nama wahana atau game" value={name} maxLength={FREE_NAME_MAX} disabled={busy} error={nameError} autoComplete="off"
      onChange={event => { setName(event.target.value); setNameError(undefined); if (step.kind === "error") setStep({ kind: "idle" }); }} />}
    <p className={css.body}>Di foto harus terlihat wahananya dan anggota kelompokmu.</p>
    {picked && (
      // eslint-disable-next-line @next/next/no-img-element
      <img className={wcss.photo} src={picked.url} alt="Pratinjau foto wahana" />
    )}
    {step.kind === "busy" && step.share !== null && <ProgressBar value={Math.round(step.share * 100)} label={step.text} thin />}
    {step.kind === "error" && <Banner tone="error">{step.text}</Banner>}
    {picked ? <>
      <Button block icon={<Send />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} onClick={() => void send()}>Kirim foto</Button>
      <Button block variant="text" disabled={busy} onClick={() => input.current?.click()}>Ambil ulang</Button>
    </> : <Button block icon={<Camera />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} onClick={() => input.current?.click()}>Ambil foto</Button>}
    <input ref={input} type="file" accept={acceptPhotos} capture="environment" className={wcss.fileInput} tabIndex={-1} aria-hidden onChange={event => void choose(event.target.files?.[0])} />
  </div>;
}
