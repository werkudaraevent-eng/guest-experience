"use client";

import { useId, useMemo, useState } from "react";
import { Eye, EyeOff, MapPin, Pencil, Plus } from "lucide-react";
import { ConsoleButton, PageHeader, Pill, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { adminRequest } from "@/components/admin/shared/api";
import { described, Field, MessageLine, problemsOf, useRun, Waiting, type Message, type Problems } from "@/components/admin/wam-acara/isi/fields";
import { Sheet, SheetError } from "@/components/admin/wam-acara/isi/Sheet";
import { formatDistance, RADIUS_M } from "@/lib/main-wam/peta/geo";
import { PETA_CATEGORIES, type PetaCategory } from "@/lib/main-wam/peta/places";
import { checkPoint, type PointCheck } from "@/lib/main-wam/peta/point";
import { mainWamAdminApi } from "@/lib/routes";
import type { AdminPeta, AdminPlace } from "@/lib/main-wam/peta/admin-board";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./peta-admin.module.css";

/*
 * Admin WAM 2026 → Peta sekitar hotel (KONTRAK 47): the places of the map around the hotel, grouped by category (each one can be hidden or changed),
 * a form to add one (the pasted Google Maps link is read only for its coordinates; the rest is typed), the event's centre point (the hotel is not final
 * in the deck, so it can be replaced; the 3 km radius stays) and where the data comes from. Before the migration the page lists the bundled places and
 * saving answers "menunggu pembaruan sistem".
 */

export const CATEGORY_LABEL: Record<PetaCategory, string> = {
  makan: "Makan", belanja: "Belanja", kesehatan: "Kesehatan", atm: "ATM dan bank", ibadah: "Ibadah", wisata: "Wisata", lainnya: "Lainnya",
};

type SheetState = { type: "place"; place: AdminPlace | null } | { type: "center" } | null;

/** "15 Des 2026" from "2026-12-15". */
const takenOn = (day: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(/\./g, "");
const coordinates = (point: { lat: number; lng: number }) => `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;

export function PetaAdmin({ initial, crumbs, title = "Peta sekitar hotel", previewSheet, previewLink }: {
  initial: AdminPeta; crumbs: readonly Crumb[]; title?: string;
  /** Dev preview only: the sheet shown at first, with a link already pasted. */
  previewSheet?: "tambah" | "ubah" | "pusat";
  previewLink?: string;
}) {
  const [board, setBoard] = useState(initial);
  const [sheet, setSheet] = useState<SheetState>(() => previewSheet === "tambah" ? { type: "place", place: null }
    : previewSheet === "ubah" ? { type: "place", place: initial.places[0] ?? null }
      : previewSheet === "pusat" ? { type: "center" } : null);
  const [message, setMessage] = useState<Message>(null);
  const [problems, setProblems] = useState<Problems>({});
  const { busy, run } = useRun(setMessage);
  const { migrated, center, counts, sources } = board;

  async function reload() {
    const fresh = await adminRequest<AdminPeta>(mainWamAdminApi.mapPlaces);
    setBoard(fresh.data!);
  }
  async function toggle(place: AdminPlace) {
    await run(`aktif-${place.id}`, async () => {
      await adminRequest(mainWamAdminApi.mapPlace(place.id), { method: "PATCH", body: JSON.stringify({ active: !place.active }) });
      await reload();
      return place.active ? `${place.name} disembunyikan dari peta peserta.` : `${place.name} tampil lagi di peta peserta.`;
    });
  }
  async function savePlace(place: AdminPlace | null, body: Record<string, unknown>): Promise<void> {
    setProblems({});
    await run("simpan", async () => {
      const result = place
        ? await adminRequest(mainWamAdminApi.mapPlace(place.id), { method: "PATCH", body: JSON.stringify(body) })
        : await adminRequest(mainWamAdminApi.mapPlaces, { method: "POST", body: JSON.stringify(body) });
      await reload(); setSheet(null);
      return result.message;
    }, error => setProblems(problemsOf(error)));
  }
  async function saveCenter(body: { name: string; lat: number; lng: number }): Promise<void> {
    setProblems({});
    await run("pusat", async () => {
      const result = await adminRequest(mainWamAdminApi.mapCenter, { method: "PUT", body: JSON.stringify(body) });
      await reload(); setSheet(null);
      return result.message;
    }, error => setProblems(problemsOf(error)));
  }

  const open = (next: SheetState) => { setProblems({}); setMessage(null); setSheet(next); };
  const groups = useMemo(() => PETA_CATEGORIES.map(category => ({ category, places: board.places.filter(place => place.category === category) })).filter(group => group.places.length > 0), [board.places]);

  return <SheetError.Provider value={message?.tone === "error" ? message.text : null}><div className={css.page}>
    <PageHeader crumbs={crumbs} title={title} subtitle="Tempat di sekitar hotel yang tampil di peta peserta. Peta dikunci pada radius 3 km dari titik pusat acara."
      actions={<ConsoleButton variant="primary" icon={<Plus size={18} aria-hidden />} disabled={!migrated} onClick={() => open({ type: "place", place: null })}>Tambah titik</ConsoleButton>} />
    {!migrated && <Waiting what="Peta sekitar hotel" />}
    <MessageLine message={message} />

    <section className={own.panel} aria-labelledby="peta-pusat">
      <div className={own.panelHead}>
        <div>
          <h2 id="peta-pusat" className={own.panelTitle}>Titik pusat acara</h2>
          <p className={own.panelSub}>Hotel belum final di deck, jadi titik ini bisa diganti.</p>
        </div>
        <ConsoleButton disabled={!migrated || busy !== null} onClick={() => open({ type: "center" })}>Ganti titik pusat</ConsoleButton>
      </div>
      <dl className={own.facts}>
        <div><dt>Hotel</dt><dd>{center.name}</dd></div>
        <div><dt>Koordinat</dt><dd>{coordinates(center)}</dd></div>
        <div><dt>Radius peta</dt><dd>{RADIUS_M / 1000} km, tetap</dd></div>
      </dl>
      {board.baseOutOfDate && <Notice tone="warning">Peta dasar (jalan, taman, air) digambar untuk titik pusat yang lama. Pin tetap benar, tetapi jalannya bisa bergeser sampai peta dasar dibangun ulang. Hubungi tim CoE.</Notice>}
      {counts.outside > 0 && <Notice tone="warning">{counts.outside} titik jatuh di luar radius 3 km dari titik pusat ini, jadi tidak tampil di peta peserta.</Notice>}
    </section>

    <section className={own.panel} aria-labelledby="peta-sumber">
      <h2 id="peta-sumber" className={own.panelTitle}>Sumber data</h2>
      <dl className={own.facts}>
        <div><dt>Tempat</dt><dd>{sources.places}, diambil {takenOn(sources.takenPlaces)}</dd></div>
        <div><dt>Peta dasar</dt><dd>{sources.base}, {takenOn(sources.takenBase)}</dd></div>
        <div><dt>Perlu dicek</dt><dd>{counts.noHours} titik tanpa jam buka, {counts.noPhone} tanpa telepon (kecuali ATM), {counts.panitiaNotes} dengan catatan pengumpul data</dd></div>
      </dl>
      <p className={css.small}>Jam buka dan telepon hanya tampil di peserta kalau ada isinya. Nomor ATM tidak pernah tampil. Catatan pengumpul data tidak tampil sama sekali.</p>
    </section>

    {board.seeded && <Notice tone="info">{migrated ? "Tabel titik masih kosong, jadi daftar di bawah memakai titik bawaan." : "Daftar di bawah adalah titik bawaan. Peserta sudah melihatnya di peta; mengubahnya baru bisa setelah pembaruan sistem."}</Notice>}

    {groups.map(group => <section key={group.category} className={css.section} aria-labelledby={`peta-${group.category}`}>
      <div className={css.sectionHead}><h2 id={`peta-${group.category}`}>{CATEGORY_LABEL[group.category]} <span className={own.count}>{group.places.length} titik</span></h2></div>
      <ul className={own.list} aria-label={`Titik ${CATEGORY_LABEL[group.category]}`}>
        {group.places.map(place => <li key={place.id} className={`${css.item} ${!place.active || !place.inside ? css.itemDraft : ""}`}>
          <div className={css.itemHead}>
            <div>
              <h3 className={css.itemTitle}>{place.name}</h3>
              <p className={css.itemSub}>{formatDistance("id", place.meters)} dari hotel{place.address ? ` · ${place.address}` : ""}</p>
            </div>
            <div className={css.actions}>
              <button type="button" className={css.iconButton} disabled={!migrated || busy !== null} onClick={() => void toggle(place)}
                aria-label={place.active ? `Sembunyikan ${place.name}` : `Tampilkan ${place.name}`} title={place.active ? "Sembunyikan dari peta" : "Tampilkan di peta"}>
                {place.active ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}
              </button>
              <button type="button" className={css.iconButton} disabled={!migrated || busy !== null} onClick={() => open({ type: "place", place })} aria-label={`Ubah ${place.name}`} title="Ubah"><Pencil size={18} aria-hidden /></button>
            </div>
          </div>
          <div className={css.chips}>
            {!place.active && <Pill tone="warn">Disembunyikan</Pill>}
            {!place.inside && <Pill tone="bad">Di luar 3 km</Pill>}
            {!place.hours && <Pill>Jam buka kosong</Pill>}
            {!place.phone && place.category !== "atm" && <Pill>Telepon kosong</Pill>}
            {place.panitiaNote && <Pill tone="warn">Ada catatan pengumpul data</Pill>}
            {place.source === "panitia" && <Pill tone="blue">Ditambah panitia</Pill>}
          </div>
        </li>)}
      </ul>
    </section>)}
    {groups.length === 0 && <div className={css.empty}><MapPin size={24} aria-hidden /><h2>Belum ada titik</h2><p>Tambah titik dengan tautan dari Google Maps.</p></div>}

    {sheet?.type === "place" && <PlaceSheet place={sheet.place} center={center} problems={problems} busy={busy === "simpan"} initialLink={previewLink} onClose={() => setSheet(null)} onSave={body => void savePlace(sheet.place, body)} />}
    {sheet?.type === "center" && <CenterSheet center={center} problems={problems} busy={busy === "pusat"} initialLink={previewLink} onClose={() => setSheet(null)} onSave={body => void saveCenter(body)} />}
  </div></SheetError.Provider>;
}

/** The result of reading the pasted link, in words under the box. */
function LinkResult({ id, status, message }: { id: string; status: PointCheck["status"]; message: string }) {
  const bad = status === "luar" || status === "tidak" || status === "pendek";
  return <p id={id} className={bad ? own.linkBad : status === "ok" ? own.linkOk : own.linkHint} role={bad ? "alert" : "status"}>{message}</p>;
}

function PlaceSheet({ place, center, problems, busy, initialLink = "", onClose, onSave }: {
  place: AdminPlace | null; center: AdminPeta["center"]; problems: Problems; busy: boolean; initialLink?: string; onClose: () => void; onSave: (body: Record<string, unknown>) => void;
}) {
  const id = useId();
  const [link, setLink] = useState(initialLink);
  const [name, setName] = useState(place?.name ?? "");
  const [category, setCategory] = useState<PetaCategory>(place?.category ?? "makan");
  const [address, setAddress] = useState(place?.address ?? "");
  const [phone, setPhone] = useState(place?.phone ?? "");
  const [hours, setHours] = useState(place?.hours ?? "");
  const [note, setNote] = useState(place?.note ?? "");
  const check = useMemo(() => checkPoint(link, center), [link, center]);
  const keepsPoint = !!place && link.trim() === "";
  const canSave = !!name.trim() && (keepsPoint || check.status === "ok");

  function submit() {
    const body: Record<string, unknown> = { name: name.trim(), category, address: address.trim() || null, phone: category === "atm" ? null : phone.trim() || null, hours: hours.trim() || null, note: note.trim() || null };
    if (check.status === "ok") { body.lat = check.lat; body.lng = check.lng; }
    onSave(body);
  }
  const showCheck = !(keepsPoint && check.status === "kosong");
  return <Sheet title={place ? `Ubah ${place.name}` : "Tambah titik"} subtitle={place ? "Kosongkan kotak tautan bila lokasinya tidak berubah." : "Tempel tautan tempat dari Google Maps; hanya koordinatnya yang dibaca."} busy={busy} onClose={onClose} onSubmit={submit}
    footer={<><ConsoleButton onClick={onClose} disabled={busy}>Batal</ConsoleButton><ConsoleButton type="submit" variant="primary" disabled={busy || !canSave}>{busy ? "Menyimpan…" : "Simpan"}</ConsoleButton></>}>
    <div className={css.group}>
      <Field id={`${id}-link`} label="Tempel tautan Google Maps" optional={!!place} error={problems.lat}>
        <input className="input" {...described(`${id}-link`, problems.lat)} aria-describedby={`${id}-result`} value={link} inputMode="url" autoComplete="off" spellCheck={false}
          placeholder="https://www.google.com/maps/place/..." onChange={event => setLink(event.target.value)} />
      </Field>
      {showCheck && <LinkResult id={`${id}-result`} status={check.status} message={check.message} />}
      <Field id={`${id}-name`} label="Nama tempat" error={problems.name}>
        <input className="input" {...described(`${id}-name`, problems.name)} value={name} maxLength={120} autoComplete="off" onChange={event => setName(event.target.value)} />
      </Field>
      <Field id={`${id}-category`} label="Kategori" error={problems.category}>
        <select className="input" {...described(`${id}-category`, problems.category)} value={category} onChange={event => setCategory(event.target.value as PetaCategory)}>
          {PETA_CATEGORIES.map(key => <option key={key} value={key}>{CATEGORY_LABEL[key]}</option>)}
        </select>
      </Field>
      <Field id={`${id}-hours`} label="Jam buka" optional error={problems.hours} hint="Ketik sendiri, mis. Setiap hari 08.00 sampai 21.00. Kosong berarti tidak tampil.">
        <input className="input" {...described(`${id}-hours`, problems.hours, true)} value={hours} maxLength={160} autoComplete="off" onChange={event => setHours(event.target.value)} />
      </Field>
      <Field id={`${id}-note`} label="Catatan untuk peserta" optional error={problems.note} hint="Satu kalimat yang berguna bagi peserta. Jangan isi catatan internal.">
        <input className="input" {...described(`${id}-note`, problems.note, true)} value={note} maxLength={300} autoComplete="off" onChange={event => setNote(event.target.value)} />
      </Field>
      <Field id={`${id}-address`} label="Alamat" optional error={problems.address}>
        <input className="input" {...described(`${id}-address`, problems.address)} value={address} maxLength={300} autoComplete="off" onChange={event => setAddress(event.target.value)} />
      </Field>
      {category !== "atm" && <Field id={`${id}-phone`} label="Telepon" optional error={problems.phone}>
        <input className="input" {...described(`${id}-phone`, problems.phone)} value={phone} maxLength={40} inputMode="tel" autoComplete="off" onChange={event => setPhone(event.target.value)} />
      </Field>}
      {category === "atm" && <p className={css.small}>Titik ATM dan bank tidak menampilkan telepon (nomornya biasanya call center bank).</p>}
    </div>
  </Sheet>;
}

function CenterSheet({ center, problems, busy, initialLink = "", onClose, onSave }: {
  center: AdminPeta["center"]; problems: Problems; busy: boolean; initialLink?: string; onClose: () => void; onSave: (body: { name: string; lat: number; lng: number }) => void;
}) {
  const id = useId();
  const [link, setLink] = useState(initialLink);
  const [name, setName] = useState(center.name);
  // The centre may go anywhere: the 3 km is held against the NEW centre afterwards, so here only the coordinates are read.
  const check = useMemo(() => checkPoint(link, { lat: 0, lng: 0 }), [link]);
  const point = check.status === "ok" || check.status === "luar" ? { lat: check.lat, lng: check.lng } : null;
  const status = point ? "ok" : check.status;
  const message = point ? `Koordinat terbaca: ${coordinates(point)}.` : check.message;
  return <Sheet title="Ganti titik pusat" subtitle="Peta, jarak, dan jalan kaki semua tempat dihitung dari titik ini. Radius tetap 3 km." busy={busy} onClose={onClose}
    onSubmit={() => point && onSave({ name: name.trim(), lat: point.lat, lng: point.lng })}
    footer={<><ConsoleButton onClick={onClose} disabled={busy}>Batal</ConsoleButton><ConsoleButton type="submit" variant="primary" disabled={busy || !point || !name.trim()}>{busy ? "Menyimpan…" : "Simpan titik pusat"}</ConsoleButton></>}>
    <div className={css.group}>
      <Notice tone="warning">Tempat yang jatuh di luar 3 km dari titik baru berhenti tampil di peta peserta. Peta dasar (jalan dan taman) perlu dibangun ulang oleh tim CoE.</Notice>
      <Field id={`${id}-link`} label="Tempel tautan Google Maps hotel" error={problems.lat}>
        <input className="input" {...described(`${id}-link`, problems.lat)} aria-describedby={`${id}-result`} value={link} inputMode="url" autoComplete="off" spellCheck={false} onChange={event => setLink(event.target.value)} />
      </Field>
      <LinkResult id={`${id}-result`} status={status} message={message} />
      <Field id={`${id}-name`} label="Nama hotel" error={problems.name}>
        <input className="input" {...described(`${id}-name`, problems.name)} value={name} maxLength={120} autoComplete="off" onChange={event => setName(event.target.value)} />
      </Field>
    </div>
  </Sheet>;
}
