"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Filter, Send } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ChipRow, FilterChip, GroupBadge, Pill, ProgressBar, Sheet, useToast, type PillTone } from "@/components/main-wam/ui";
import { failText, mwRequest, MwRequestError } from "@/components/main-wam/peserta/request";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import { mainWamApi } from "@/lib/routes";
import { bingoShownHours } from "@/lib/main-wam/bingo";
import { WAHANA_HOLD_MINUTES, WAHANA_RIDES_PER_PERSON, type WahanaRideView, type WahanaStatus, type WahanaView } from "@/lib/main-wam/wahana";
import { prepareWahanaPhoto, uploadWahanaPhoto, type WahanaTicket } from "./wahanaFoto";
import { DoseLegend, DoseTag } from "../dose/Dose";
import { PlacePhoto } from "../dose/PlacePhoto";
import { SessionTime, useSessionClock } from "../dose/SessionTime";
import { doseOfTier, dosesIn, type DoseKey } from "@/lib/main-wam/dose";
import { FreePhotos, useFreePhotos } from "../foto-bebas/FreePhotos";
import type { FreeView } from "@/lib/main-wam/foto-bebas";
import mood from "../dose/mood.module.css";
import css from "../game.module.css";
import wcss from "./wahana.module.css";

const STATUS: Record<WahanaStatus, { tone: PillTone; label: string }> = {
  sah: { tone: "success", label: "Sah" },
  ditinjau: { tone: "warning", label: "Ditinjau" },
  ditolak: { tone: "error", label: "Ditolak" },
};
const WIB = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
const clock = (iso: string | null) => (iso ? WIB.format(new Date(iso)).replace(":", ".") : "");

/** Jatim Park Time Bank Race (FigCraft halaman 23): satu halaman tanpa tab. Mode demo: data contoh, tidak ada yang dikirim. */
export function WahanaScreen({ initial, free: initialFree = null }: { initial: WahanaView; free?: FreeView | null }) {
  const free = useFreePhotos(initialFree);
  const [view, setView] = useState(initial);
  const [dose, setDose] = useState<DoseKey | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const toast = useToast();

  const picked = view.rides.find(r => r.id === pickedId) ?? null;
  const shown = view.rides.filter(r => !dose || doseOfTier(r.tier).key === dose);
  const doses = dosesIn(view.rides.map(ride => doseOfTier(ride.tier).key));
  const canPlay = view.sample || !!view.group;
  // Slots are taken only while the session runs; a photo of a slot already held may still be sent after it.
  const time = useSessionClock(view.hours && bingoShownHours(view.hours));
  const gate = view.hours?.gate;
  const running = view.sample || (gate ? gate.state === "buka" : view.trial || !time || time.phase === "jalan");
  const shownHours = view.hours && bingoShownHours(view.hours);

  function close() {
    setPickedId(null);
    setCamera(false);
  }

  async function claimSlot(ride: WahanaRideView) {
    if (!ride.active || busy) return;
    if (view.sample) {
      setView(prev => ({ ...prev, rides: prev.rides.map(r => r.id === ride.id ? { ...r, mine: true, slotsTaken: Math.min(r.slotsTotal, r.slotsTaken + 1) } : { ...r, mine: false }) }));
      close();
      toast.show({ text: `Slot ${ride.name} dipegang (otomatis lepas ${WAHANA_HOLD_MINUTES} menit)`, tone: "success" });
      return;
    }
    setBusy(true);
    try {
      const { data } = await mwRequest<WahanaView>(mainWamApi.wahanaSlot(ride.id), { method: "POST" });
      setView(data);
      close();
      toast.show({ text: `Slot ${ride.name} dipegang (otomatis lepas ${WAHANA_HOLD_MINUTES} menit)`, tone: "success" });
    } catch (error) {
      // The open sheet lies over the toast, so the reason would not be read.
      close();
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  function openCamera() {
    if (view.sample) {
      close();
      toast.show({ text: "Kamera untuk teman siap digunakan", tone: "info" });
      return;
    }
    setCamera(true);
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={mood.action} aria-labelledby="race-nama">
          <h2 id="race-nama" className={mood.name}>Jatim Park <span>Time Bank Race</span></h2>
          <p className={mood.lead}>Seperti masuk ke film action: waktu terus berjalan, kejar poin sebanyak mungkin.</p>
          {shownHours && <SessionTime hours={shownHours} clock={time} />}
          <div className={css.row}>
            {view.group ? <span className={css.bingoHead}><GroupBadge number={view.group.number} size="s" /><b className={mood.lead}>Kelompok {view.group.name}</b></span> : <span />}
            <Pill tone="primary">{view.points + (free.view?.points ?? 0)} poin</Pill>
          </div>
          {view.sample && (
            <div className={css.rowWrap}>
              <Pill tone="success">Bonus kompak +100</Pill>
              <Pill tone="success">Bonus jelajah +75</Pill>
            </div>
          )}
          <p className={css.body}>Maksimal {WAHANA_RIDES_PER_PERSON} wahana berbeda per orang, 1 slot dipegang sekaligus. Pemotret berdiri di luar pagar wahana.</p>
          <DoseLegend doses={doses} />
          {free.view ? <p className={css.body}><b>Wahana lain juga dapat poin.</b> Daftarnya di bawah daftar wahana ini.</p>
            : <p className={css.body}><b>Kamu juga bebas naik wahana lain</b>, tanpa aplikasi. Poin hanya dari wahana di daftar ini.</p>}
        </section>
        {view.trial && time && time.phase !== "jalan" && <Banner tone="info">Mode uji: slot bisa diambil di luar jam sesi. Setelah aplikasi dibuka untuk semua, slot hanya terbuka selama sesi.</Banner>}
        {view.sample && <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>}
        {!view.sample && !view.group && <Banner tone="info">Kamu belum masuk kelompok. Slot dan foto wahana terbuka setelah kelompok diumumkan.</Banner>}

        {view.members.length > 0 && (
          <div className={css.memberStrip} aria-label="Progres anggota kelompok">
            {view.members.map(m => (
              <span key={m.id} className={css.memberChip}>{m.name} · {m.count}/{WAHANA_RIDES_PER_PERSON}</span>
            ))}
          </div>
        )}

        <ChipRow scroll label="Saring wahana">
          <FilterChip selected={!dose} icon={Filter} onClick={() => setDose(null)}>Semua</FilterChip>
          {doses.map(d => <FilterChip key={d.key} selected={dose === d.key} onClick={() => setDose(d.key)}>{d.name}</FilterChip>)}
        </ChipRow>

        {!view.rides.length && <Banner tone="info">Daftar wahana belum disiapkan panitia.</Banner>}

        <div className={css.rideGrid}>
          {shown.map(r => (
            <button
              key={r.id}
              type="button"
              className={`${css.rideCard} ${!r.active ? css.rideCardOff : ""}`}
              onClick={() => { setCamera(false); setPickedId(r.id); }}
            >
              <span className={css.rideText}>
                <DoseTag dose={doseOfTier(r.tier)} />
                <span className={css.rideName}>{r.name}</span>
                <span className={css.rideMeta}>{[r.heightReq, `+${r.points} poin`].filter(Boolean).join(" · ")}</span>
              </span>
              <RidePill ride={r} />
            </button>
          ))}
        </div>

        {free.view && <FreePhotos {...free} view={free.view} listed={view.rides.map(ride => ride.name)} />}

        {view.submissions.length > 0 && (
          <section className={css.stack} aria-label="Foto wahana kelompok">
            <p className={css.kicker}>Foto kelompok</p>
            {view.submissions.map(s => (
              <div key={s.id} className={css.card}>
                <div className={css.row}>
                  <span className={css.rideText}>
                    <span className={css.rideName}>{s.rideName}</span>
                    <span className={css.rideMeta}>{[s.riderName, clock(s.at), s.status === "ditolak" ? s.note : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  <Pill tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Pill>
                </div>
              </div>
            ))}
          </section>
        )}

        <Sheet
          open={!!picked}
          onClose={close}
          locked={busy || sending}
          title={picked?.name ?? "Wahana"}
          subtitle={picked ? [doseOfTier(picked.tier).name, `+${picked.points} poin`, picked.heightReq].filter(Boolean).join(" · ") : undefined}
        >
          {picked && (
            <div className={css.stack}>
              {!camera && (picked.imageUrl || picked.about) && <PlacePhoto src={picked.imageUrl} name={picked.name} about={picked.about} named={false} />}
              {picked.photoRule && <p className={css.body}>{picked.photoRule}</p>}
              <p className={css.body}>Slot kelompok: {picked.slotsTaken} dari {picked.slotsTotal} terpakai.</p>
              {picked.mine && picked.myExpiresAt && <p className={css.body}>Slotmu lepas otomatis pukul {clock(picked.myExpiresAt)}.</p>}
              {!picked.active ? (
                <Banner tone="warning">Wahana ini sedang dinonaktifkan sementara oleh panitia.</Banner>
              ) : camera ? (
                <PhotoPanel ride={picked} ready={view.ready} onBusy={setSending} onBack={() => setCamera(false)}
                  onSent={next => { setView(next); close(); toast.show({ text: "Foto terkirim. Panitia akan meninjau.", tone: "success" }); }} />
              ) : (
                <>
                  <Button block onClick={() => void claimSlot(picked)} loading={busy}
                    disabled={!canPlay || !running || picked.mine || (!picked.mine && picked.slotsTaken >= picked.slotsTotal)}>
                    {picked.mine ? "Kamu sedang memegang slot" : !running ? gate ? "Ditutup panitia" : (time?.phase === "belum" ? "Sesi belum mulai" : "Waktu habis") : picked.slotsTaken >= picked.slotsTotal ? "Slot kelompok penuh" : "Ambil slot wahana"}
                  </Button>
                  <Button block variant="secondary" icon={<Camera />} disabled={!canPlay || busy} onClick={openCamera}>
                    Kamera untuk teman
                  </Button>
                </>
              )}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}

function RidePill({ ride }: { ride: WahanaRideView }) {
  if (!ride.active) return <Pill tone="neutral">Nonaktif</Pill>;
  if (ride.mine) return <Pill tone="active">Slotmu</Pill>;
  if (ride.groupStatus === "sah") return <Pill tone="success">Sah</Pill>;
  return <Pill tone={ride.slotsTaken >= ride.slotsTotal ? "warning" : "success"}>{`${ride.slotsTaken}/${ride.slotsTotal} slot`}</Pill>;
}

type Step = { kind: "idle" } | { kind: "busy"; text: string; share: number | null } | { kind: "error"; text: string };

/** "Kamera untuk teman": whom the photo is of (a member holding a slot here), the photo, then send it for review. */
function PhotoPanel({ ride, ready, onBusy, onBack, onSent }: { ride: WahanaRideView; ready: boolean; onBusy: (busy: boolean) => void; onBack: () => void; onSent: (view: WahanaView) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [riderId, setRiderId] = useState<string | null>(() => (ride.holders.find(h => !h.me) ?? ride.holders[0])?.id ?? null);
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const busy = step.kind === "busy";

  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);
  useEffect(() => { onBusy(busy); }, [busy, onBusy]);

  if (!ready) return <Banner tone="warning">Pengiriman foto belum tersedia. Hubungi panitia.</Banner>;
  if (!ride.holders.length) {
    return (
      <>
        <Banner tone="info">Belum ada anggota kelompok yang memegang slot wahana ini. Ambil slot dulu, lalu kirim fotonya.</Banner>
        <Button block variant="text" onClick={onBack}>Kembali</Button>
      </>
    );
  }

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
    if (!picked || !riderId) return;
    setStep({ kind: "busy", text: "Mengunggah 0%", share: 0 });
    try {
      const view = await uploadWahanaPhoto(picked.blob,
        async size => (await mwRequest<WahanaTicket>(mainWamApi.wahanaPhotoStart(ride.id), { method: "POST", json: { size, riderId } })).data,
        async body => (await mwRequest<WahanaView>(mainWamApi.wahanaPhotoConfirm(ride.id), { method: "POST", json: { ...body, riderId } })).data,
        share => setStep({ kind: "busy", text: share < 1 ? `Mengunggah ${Math.round(share * 100)}%` : "Menyimpan", share }));
      setPicked(null);
      setStep({ kind: "idle" });
      onSent(view);
    } catch (error) {
      setStep({ kind: "error", text: error instanceof MwRequestError || !(error instanceof Error) || !error.message ? failText(error) : error.message });
    }
  }

  return (
    <>
      <ChipRow scroll label="Foto untuk">
        {ride.holders.map(h => (
          <FilterChip key={h.id} selected={riderId === h.id} disabled={busy} onClick={() => setRiderId(h.id)}>
            {h.me ? "Kamu" : h.name}
          </FilterChip>
        ))}
      </ChipRow>
      {picked && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={wcss.photo} src={picked.url} alt="Pratinjau foto wahana" />
      )}
      {step.kind === "busy" && step.share !== null && <ProgressBar value={Math.round(step.share * 100)} label={step.text} thin />}
      <p className={wcss.status} role={step.kind === "error" ? "alert" : "status"}>
        {step.kind === "error" ? step.text : step.kind === "busy" && step.share === null ? step.text : ""}
      </p>
      {picked ? (
        <>
          <Button block icon={<Send />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} disabled={!riderId} onClick={() => void send()}>Kirim foto</Button>
          <Button block variant="text" disabled={busy} onClick={() => input.current?.click()}>Ambil ulang</Button>
        </>
      ) : (
        <>
          <Button block icon={<Camera />} loading={busy} loadingLabel={step.kind === "busy" ? step.text : undefined} onClick={() => input.current?.click()}>Ambil foto</Button>
          <Button block variant="text" disabled={busy} onClick={onBack}>Kembali</Button>
        </>
      )}
      <input ref={input} type="file" accept={acceptPhotos} capture="environment" className={wcss.fileInput} tabIndex={-1} aria-hidden
        onChange={event => void choose(event.target.files?.[0])} />
    </>
  );
}
