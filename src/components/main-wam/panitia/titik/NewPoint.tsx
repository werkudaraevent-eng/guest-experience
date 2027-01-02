"use client";

import { useState } from "react";
import { Check, LocateFixed, Search } from "lucide-react";
import { Button, List, ListRow, Segmented, Sheet, TextField } from "@/components/main-wam/ui";
import type { KnownPoint } from "@/lib/main-wam/momen/place";
import { linkWords, parseMapsLink } from "@/lib/main-wam/peta/link";
import { GATHER_RADII, GATHER_SAVE_ACCURACY_M, type GatherAction } from "@/lib/main-wam/titik";
import { bestFix, type FixFailure } from "@/components/main-wam/titik/fix";
import { ErrorLine } from "../parts";
import css from "./gather.module.css";

type Input = Omit<Extract<GatherAction, { action: "simpan" }>, "action">;
type Source = "sini" | "daftar" | "tautan";
type Here = { kind: "belum" | "membaca" } | { kind: "ada"; lat: number; lng: number; accuracy: number } | { kind: "galat"; text: string };
const SHOWN = 6;

const failure = (why: unknown) => (why as FixFailure) === "ditolak" ? "Izin lokasi ditolak. Izinkan lokasi untuk aplikasi ini di pengaturan HP, atau pakai cara lain di atas." : "GPS belum terbaca. Coba di tempat terbuka, atau pakai cara lain di atas.";

/** A new place for Titik kumpul: where the panitia stands, a place the event already knows, or a Google Maps link. Coordinates are never typed or guessed. */
export function NewPoint({ open, known, busy, onClose, onSave }: { open: boolean; known: KnownPoint[]; busy: boolean; onClose: () => void; onSave: (input: Input) => Promise<void> }) {
  return <Body key={open ? "buka" : "tutup"} {...{ open, known, busy, onClose, onSave }} />;
}

function Body({ open, known, busy, onClose, onSave }: Parameters<typeof NewPoint>[0]) {
  const [name, setName] = useState("");
  const [source, setSource] = useState<Source>("sini");
  const [here, setHere] = useState<Here>({ kind: "belum" });
  const [picked, setPicked] = useState<KnownPoint | null>(null);
  const [query, setQuery] = useState("");
  const [link, setLink] = useState("");
  const [radius, setRadius] = useState("200");
  const [tried, setTried] = useState(false);

  const parsed = parseMapsLink(link);
  const place = source === "sini" ? (here.kind === "ada" ? here : null) : source === "daftar" ? picked : parsed.status === "ok" ? parsed : null;
  const words = query.trim().toLowerCase();
  const matches = known.filter(point => point.name.toLowerCase().includes(words));

  async function locate() {
    setHere({ kind: "membaca" });
    try {
      const fix = await bestFix({ goodM: 15, waitMs: 12_000 });
      setHere(fix.accuracy <= GATHER_SAVE_ACCURACY_M ? { kind: "ada", lat: fix.latitude, lng: fix.longitude, accuracy: Math.round(fix.accuracy) }
        : { kind: "galat", text: `Lokasi kurang akurat (${Math.round(fix.accuracy)} m). Coba lagi di tempat terbuka.` });
    } catch (why) { setHere({ kind: "galat", text: failure(why) }); }
  }
  async function save() {
    setTried(true);
    if (!place || !name.trim()) return;
    await onSave({ name: name.trim(), lat: place.lat, lng: place.lng, radiusM: Number(radius) as Input["radiusM"] });
  }

  return <Sheet open={open} onClose={onClose} locked={busy} title="Tambah titik" footer={<Button block icon={<Check />} loading={busy} onClick={() => void save()}>Simpan titik</Button>}>
    <div className={css.form}>
      <div className={css.field}><span>Ambil lokasi dari</span>
        <Segmented label="Ambil lokasi dari" value={source} onChange={value => { setSource(value); setTried(false); }} options={[{ value: "sini", label: "HP saya" }, { value: "daftar", label: "Tempat acara" }, { value: "tautan", label: "Tautan peta" }]} /></div>

      {source === "sini" && <div className={css.field}>
        <p className={css.note}>Berdiri di titiknya, lalu baca lokasi HP-mu.</p>
        <Button block variant="tonal" icon={<LocateFixed />} loading={here.kind === "membaca"} loadingLabel="Membaca lokasi" onClick={() => void locate()}>{here.kind === "ada" ? "Baca ulang lokasi" : "Baca lokasi HP saya"}</Button>
        {here.kind === "ada" && <p className={css.good} role="status"><Check aria-hidden />{`Lokasi terbaca, ketelitian ${here.accuracy} m`}</p>}
        {here.kind === "galat" && <ErrorLine>{here.text}</ErrorLine>}
      </div>}
      {source === "daftar" && <div className={css.field}>
        <TextField label="Cari tempat" search icon={<Search />} type="search" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} />
        {matches.length > 0 ? <List label="Tempat acara">{matches.slice(0, SHOWN).map(point => <ListRow key={point.name} title={point.name} chevron={false} aria-pressed={picked?.name === point.name}
          trailing={picked?.name === point.name ? <Check aria-hidden className={css.check} /> : undefined} onClick={() => { setPicked(point); setName(point.name); }} />)}</List>
          : <p className={css.note}>Tidak ada tempat yang cocok.</p>}
        {matches.length > SHOWN && <p className={css.note}>{`${matches.length - SHOWN} tempat lain. Ketik namanya untuk mencari.`}</p>}
      </div>}
      {source === "tautan" && <TextField label="Tautan Google Maps" inputMode="url" autoComplete="off" value={link} onChange={event => setLink(event.target.value)}
        error={parsed.status === "pendek" || parsed.status === "tidak" ? linkWords[parsed.status] : undefined} help={parsed.status === "ok" ? "Koordinat terbaca." : parsed.status === "kosong" ? linkWords.kosong : undefined} />}
      {tried && !place && here.kind !== "galat" && <ErrorLine>Lokasi titik belum ada.</ErrorLine>}

      <TextField label="Nama titik" maxLength={60} autoComplete="off" value={name} onChange={event => setName(event.target.value)} error={tried && !name.trim() ? "Isi nama titik." : undefined} />
      <div className={css.field}><span>Dihitung sampai dalam jarak</span>
        <Segmented label="Dihitung sampai dalam jarak" value={radius} onChange={setRadius} options={GATHER_RADII.map(value => ({ value: `${value}`, label: `${value} m` }))} /></div>
    </div>
  </Sheet>;
}
