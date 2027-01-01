"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Clock, ImagePlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { buttonClass, ConsoleButton, Pill } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { isHeld, tidyVenue, venueContentSchema, VENUE_LIMITS as L, VENUE_PHOTO_BYTES, type AdminVenue, type VenueBoard, type VenueContent } from "@/lib/main-wam/admin/tempat";
import { moveItem } from "@/lib/main-wam/ceklis/draft";
import { ensureDisplayableFile } from "@/lib/main-wam/momen/heic";
import { mainWamAdminApi } from "@/lib/routes";
import { shrinkPhoto } from "../game/square-photo";
import { described, Field, SwitchRow, type Problems } from "../isi/fields";
import { Sheet, SheetError } from "../isi/Sheet";
import isi from "../isi/isi.module.css";
import css from "./tempat.module.css";

/*
 * Admin WAM 2026 → Tempat dan hotel → Ubah: one venue as participants read it. Nothing changes for them before Simpan.
 * What is taken off can be brought back with "Urungkan" until the next change. A field's problem is kept by its path in
 * the venue ("sections.1.items.0.name"), the same words the schema gives.
 */

type Photo = VenueContent["photos"][number];
type Section = VenueContent["sections"][number];
type Item = Section["items"][number];
type Uploaded = { key: string; src: string; width: number; height: number };

const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(/ pukul |, /, " ");
/** <input type=datetime-local> in Jakarta time ↔ ISO. */
const toLocal = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16);
const fromLocal = (value: string) => `${value}:00+07:00`;
const replaced = <T,>(list: readonly T[], index: number, change: Partial<T>) => list.map((entry, at) => at === index ? { ...entry, ...change } : entry);
const without = <T,>(list: readonly T[], index: number) => list.filter((_, at) => at !== index);
const contentOf = ({ published, name, address, aliases, about, reason, facts, photos, sections }: AdminVenue): VenueContent => ({ published, name, address, aliases, about, reason, facts, photos, sections });

/** Up, down and away for one row of a list. */
function Moves({ said, index, count, onMove, onRemove, disabled }: { said: string; index: number; count: number; onMove: (by: -1 | 1) => void; onRemove: () => void; disabled?: boolean }) {
  return <div className={css.moves}>
    <button type="button" className={isi.iconButton} disabled={disabled || index === 0} onClick={() => onMove(-1)} aria-label={`Naikkan ${said}`} title="Naikkan"><ArrowUp size={18} aria-hidden /></button>
    <button type="button" className={isi.iconButton} disabled={disabled || index === count - 1} onClick={() => onMove(1)} aria-label={`Turunkan ${said}`} title="Turunkan"><ArrowDown size={18} aria-hidden /></button>
    <button type="button" className={`${isi.iconButton} ${isi.iconDanger}`} disabled={disabled} onClick={onRemove} aria-label={`Hapus ${said}`} title="Hapus"><Trash2 size={18} aria-hidden /></button>
  </div>;
}

export function VenueEditor({ board, venue, isNew = false, preview, now, onClose, onSaved }: { board: VenueBoard; venue: AdminVenue; /** Added on Simpan. */ isNew?: boolean; preview: boolean; now: number; onClose: () => void; onSaved: (board: VenueBoard, text: string) => void }) {
  const id = useId();
  const [saved] = useState(() => contentOf(venue));
  const [draft, setDraft] = useState(saved);
  const [links, setLinks] = useState(board.links);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problems>({});
  const [leaving, setLeaving] = useState(false);
  const [undo, setUndo] = useState<{ text: string; draft: VenueContent } | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const body = useRef<HTMLDivElement>(null);
  /** Goes up with every refused save: the first field to correct then gets the focus. */
  const [refused, setRefused] = useState(0);
  useEffect(() => { if (refused) body.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [refused]);

  const change = (next: (venue: VenueContent) => Partial<VenueContent>) => { setError(null); setProblems({}); setLeaving(false); setUndo(null); setDraft(old => ({ ...old, ...next(old) })); };
  /** Takes something off, with a way back. */
  const remove = (text: string, next: (venue: VenueContent) => Partial<VenueContent>) => { const before = draft; change(next); setUndo({ text, draft: before }); };
  const waiting = busy || uploading !== null;
  const close = () => { if (waiting) return; if (leaving || JSON.stringify(draft) === JSON.stringify(saved)) onClose(); else setLeaving(true); };
  const field = (path: string) => ({ ...described(`${id}-${path}`, problems[path]) });
  const row = (path: string) => ({ id: `${id}-${path}`, error: problems[path] });

  async function save() {
    const tidy = tidyVenue(draft);
    setDraft(tidy); setUndo(null); setError(null);
    const read = venueContentSchema.safeParse(tidy);
    if (!read.success) {
      const found: Problems = {};
      for (const issue of read.error.issues) found[issue.path.join(".")] ??= issue.message;
      setProblems(found);
      setOpen(old => new Set([...old, ...read.error.issues.flatMap(issue => issue.path[0] === "sections" && typeof issue.path[1] === "number" ? [tidy.sections[issue.path[1]].id] : issue.path[0] === "aliases" ? ["agenda"] : [])]));
      const count = Object.keys(found).length;
      setError(count === 1 ? Object.values(found)[0] : `${count} isian perlu diperbaiki. Yang pertama: ${Object.values(found)[0]}`);
      setRefused(times => times + 1);
      return;
    }
    if (preview) { setError("Pratinjau: tidak ada yang disimpan."); return; }
    setBusy(true);
    try {
      const { data, message } = isNew
        ? await adminRequest<VenueBoard>(mainWamAdminApi.venues, { method: "POST", body: JSON.stringify({ venue: read.data }) })
        : await adminRequest<VenueBoard>(mainWamAdminApi.venue(venue.id), { method: "PUT", body: JSON.stringify({ version: venue.version, venue: read.data }) });
      if (data) onSaved(data, message || "Tersimpan.");
    } catch (problem) { setError(errorMessage(problem)); }
    finally { setBusy(false); }
  }

  /** Stores one photo and adds it to the list at `where`; it belongs to the venue once that is saved. */
  async function upload(where: string, file: File | undefined, add: (photo: Photo) => void) {
    if (!file) return;
    setUploading(where); setError(null); setLeaving(false);
    try {
      let photo: Uploaded;
      if (preview) photo = { key: `/pratinjau/${crypto.randomUUID()}`, src: URL.createObjectURL(file), width: 4, height: 3 };
      else {
        const small = await shrinkPhoto(await ensureDisplayableFile(file), 2000);
        if (small.size > VENUE_PHOTO_BYTES) throw new Error("Foto ini lebih dari 4 MB. Perkecil dulu, lalu unggah lagi.");
        const form = new FormData();
        form.set("file", small);
        photo = (await adminRequest<Uploaded>(mainWamAdminApi.venuePhoto, { method: "POST", body: form })).data!;
      }
      setLinks(old => ({ ...old, [photo.key]: photo.src }));
      add({ key: photo.key, caption: "", credit: null, width: photo.width, height: photo.height, from: null });
    } catch (problem) { setError(errorMessage(problem)); }
    finally { setUploading(null); }
  }

  const photoList = (path: string, photos: readonly Photo[], max: number, set: (next: (photos: Photo[]) => Photo[]) => (venue: VenueContent) => Partial<VenueContent>): ReactNode => <>
    {photos.length > 0 && <ol className={css.rows} aria-label="Daftar foto">{photos.map((photo, index) => {
      const at = `${path}.${index}`, said = `foto ${index + 1}`, patch = (next: Partial<Photo>) => change(set(list => replaced(list, index, next)));
      return <li key={photo.key} className={`${css.row} ${css.photoRow}`}>
        {links[photo.key]
          // eslint-disable-next-line @next/next/no-img-element -- a private photo behind a signed address
          ? <img className={css.photo} src={links[photo.key]} alt={photo.caption || said} loading="lazy" width={photo.width} height={photo.height} />
          : <span className={`${css.photo} ${css.noCover}`}><span className={isi.small}>Tidak termuat</span></span>}
        <div className={css.words}>
          <div className={css.wide}><Field {...row(`${at}.caption`)} label={`Keterangan ${said}`}><input className="input" {...field(`${at}.caption`)} value={photo.caption} maxLength={L.caption} placeholder="Apa yang terlihat di foto" onChange={event => patch({ caption: event.target.value })} /></Field></div>
          <div className={css.wide}><Field {...row(`${at}.credit`)} label={`Pembuat atau sumber ${said}`} optional><input className="input" {...field(`${at}.credit`)} value={photo.credit ?? ""} maxLength={L.credit} onChange={event => patch({ credit: event.target.value || null })} /></Field></div>
          {photo.from ? <div className={`${css.wide} ${css.held}`}>
            {isHeld(photo, now) && <Pill tone="warn">{`Ditahan sampai ${when(photo.from)} WIB`}</Pill>}
            <Field {...row(`${at}.from`)} label={`Tampil mulai (WIB), ${said}`} hint="Sebelum waktu ini peserta belum melihatnya, supaya jawaban Guess the Spot tidak bocor."><input className="input" type="datetime-local" {...field(`${at}.from`)} value={toLocal(photo.from)} onChange={event => { if (event.target.value) patch({ from: fromLocal(event.target.value) }); }} /></Field>
            <button type="button" className={isi.textButton} onClick={() => remove(`Batas waktu ${said} dilepas.`, set(list => replaced(list, index, { from: null })))}>Lepas batas waktu</button>
          </div> : <button type="button" className={isi.textButton} onClick={() => patch({ from: fromLocal(toLocal(new Date(now + 24 * 3600_000).toISOString())) })}><Clock size={16} aria-hidden />Tahan {said} dulu</button>}
        </div>
        <Moves said={said} index={index} count={photos.length} disabled={waiting} onMove={by => change(set(list => moveItem(list, index, by)))} onRemove={() => remove(`Foto ${index + 1} dihapus.`, set(list => without(list, index)))} />
      </li>;
    })}</ol>}
    {problems[path] && <p className={isi.error}>{problems[path]}</p>}
    {photos.length < max ? board.storage && <div><label className={`${buttonClass()} ${isi.fileInput} ${css.upload}`}>
      <ImagePlus size={18} aria-hidden />{uploading === path ? "Mengunggah…" : "Tambah foto"}
      <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" disabled={waiting} onChange={event => { void upload(path, event.target.files?.[0], photo => change(set(list => [...list, photo]))); event.target.value = ""; }} />
    </label></div> : <p className={isi.hint}>{`Paling banyak ${max} foto.`}</p>}
  </>;

  const part = (section: Section, place: number) => {
    const path = `sections.${place}`, name = section.title.trim() || `bagian ${place + 1}`;
    const set = (next: (section: Section) => Partial<Section>) => (old: VenueContent) => ({ sections: replaced(old.sections, place, next(old.sections[place])) });
    const patchItem = (index: number, next: Partial<Item>) => change(set(old => ({ items: replaced(old.items, index, next) })));
    return <details key={section.id} className={css.part} open={open.has(section.id)} onToggle={event => { const shown = event.currentTarget.open; setOpen(old => { if (old.has(section.id) === shown) return old; const next = new Set(old); if (shown) next.add(section.id); else next.delete(section.id); return next; }); }}>
      <summary><span><strong>{name}</strong><small>{`${section.items.length} baris, ${section.photos.length} foto`}</small></span><ChevronDown size={20} aria-hidden /></summary>
      <div className={css.partBody}>
        <Field {...row(`${path}.title`)} label="Judul bagian"><input className="input" {...field(`${path}.title`)} value={section.title} maxLength={L.sectionTitle} placeholder="mis. Tempat makan" onChange={event => change(set(() => ({ title: event.target.value })))} /></Field>
        <Field {...row(`${path}.note`)} label="Catatan di bawah judul" optional><textarea className="textarea" rows={2} {...field(`${path}.note`)} value={section.note ?? ""} maxLength={L.sectionNote} onChange={event => change(set(() => ({ note: event.target.value || null })))} /></Field>
        {section.items.length > 0 && <ol className={css.rows} aria-label={`Isi ${name}`}>{section.items.map((item, index) => {
          const at = `${path}.items.${index}`, said = item.name.trim() || `baris ${index + 1}`;
          return <li key={index} className={css.row}>
            <div className={css.words}>
              <div className={css.wide}><Field {...row(`${at}.name`)} label="Nama"><input className="input" {...field(`${at}.name`)} value={item.name} maxLength={L.itemName} onChange={event => patchItem(index, { name: event.target.value })} /></Field></div>
              <Field {...row(`${at}.where`)} label="Lantai atau letak" optional><input className="input" {...field(`${at}.where`)} value={item.where ?? ""} maxLength={L.itemWhere} placeholder="mis. Lantai 1, sebelah lobi" onChange={event => patchItem(index, { where: event.target.value || null })} /></Field>
              <Field {...row(`${at}.cost`)} label="Biaya"><select className="select" {...field(`${at}.cost`)} value={item.cost ?? ""} onChange={event => patchItem(index, { cost: (event.target.value || null) as Item["cost"] })}><option value="">Tidak ditulis</option><option value="gratis">Gratis</option><option value="berbayar">Berbayar</option></select></Field>
              <div className={css.wide}><Field {...row(`${at}.detail`)} label="Keterangan" optional><textarea className="textarea" rows={2} {...field(`${at}.detail`)} value={item.detail ?? ""} maxLength={L.itemDetail} onChange={event => patchItem(index, { detail: event.target.value || null })} /></Field></div>
            </div>
            <Moves said={said} index={index} count={section.items.length} onMove={by => change(set(old => ({ items: moveItem(old.items, index, by) })))} onRemove={() => remove(`${said} dihapus.`, set(old => ({ items: without(old.items, index) })))} />
          </li>;
        })}</ol>}
        {problems[`${path}.items`] && <p className={isi.error}>{problems[`${path}.items`]}</p>}
        {section.items.length < L.items && <div><button type="button" className={isi.textButton} onClick={() => change(set(old => ({ items: [...old.items, { name: "", where: null, detail: null, cost: null }] })))}><Plus size={18} aria-hidden />{`Tambah baris di ${name}`}</button></div>}
        <h4 className={css.boxTitle}>Foto</h4>
        {photoList(`${path}.photos`, section.photos, L.sectionPhotos, next => set(old => ({ photos: next(old.photos) })))}
        <div className={css.partFoot}>
          <button type="button" className={isi.textButton} disabled={place === 0} onClick={() => change(old => ({ sections: moveItem(old.sections, place, -1) }))}><ArrowUp size={18} aria-hidden />Naikkan bagian</button>
          <button type="button" className={isi.textButton} disabled={place === draft.sections.length - 1} onClick={() => change(old => ({ sections: moveItem(old.sections, place, 1) }))}><ArrowDown size={18} aria-hidden />Turunkan bagian</button>
          <button type="button" className={`${isi.textButton} ${isi.dangerButton}`} disabled={waiting} onClick={() => remove(`Bagian ${name} dihapus.`, old => ({ sections: without(old.sections, place) }))}><Trash2 size={18} aria-hidden />{`Hapus bagian ${name}`}</button>
        </div>
      </div>
    </details>;
  };

  const footer = leaving ? <>
    <p className={css.undo} role="alert"><strong>Perubahanmu belum disimpan.</strong></p>
    <ConsoleButton onClick={onClose}>Buang perubahan</ConsoleButton>
    <ConsoleButton variant="primary" onClick={() => setLeaving(false)}>Lanjut mengubah</ConsoleButton>
  </> : <>
    {undo && <p className={css.undo} role="status">{undo.text}<button type="button" className={isi.textButton} disabled={waiting} onClick={() => { setDraft(undo.draft); setUndo(null); }}><RotateCcw size={16} aria-hidden />Urungkan</button></p>}
    <ConsoleButton disabled={waiting} onClick={close}>Batal</ConsoleButton>
    <ConsoleButton variant="primary" type="submit" disabled={waiting}>{busy ? "Menyimpan…" : uploading ? "Mengunggah foto…" : "Simpan"}</ConsoleButton>
  </>;

  return <SheetError.Provider value={error}>
    <Sheet title={isNew ? "Tambah tempat" : `Ubah ${venue.name}`} subtitle={isNew ? "Tersembunyi sampai kamu menyalakan Tampilkan ke peserta." : "Peserta baru melihat perubahannya setelah kamu menekan Simpan."} wide busy={waiting} onClose={close} onSubmit={() => { if (!leaving) void save(); }} footer={footer}>
      <div ref={body} className={isi.page}>
        <SwitchRow title="Tampilkan ke peserta" sub={venue.hotel ? "Kalau dimatikan, menu Info hotel ikut hilang." : "Kalau dimatikan, cerita tempat ini hilang dari Agenda dan Sekitar hotel."} checked={draft.published} onChange={published => change(() => ({ published }))} />
        <Field {...row("name")} label="Nama tempat" hint="Tulis sama dengan nama tempat di Rundown, supaya ceritanya muncul di sesi itu."><input className="input" {...field("name")} value={draft.name} maxLength={L.name} onChange={event => change(() => ({ name: event.target.value }))} /></Field>
        <Field {...row("address")} label="Alamat" optional><input className="input" {...field("address")} value={draft.address ?? ""} maxLength={L.address} onChange={event => change(() => ({ address: event.target.value || null }))} /></Field>
        <Field {...row("about")} label="Deskripsi" hint={`${draft.about.length} dari ${L.about} karakter`}><textarea className="textarea" rows={4} {...field("about")} value={draft.about} maxLength={L.about} onChange={event => change(() => ({ about: event.target.value }))} /></Field>
        <Field {...row("reason")} label="Kenapa kita ke sini" hint={`${draft.reason.length} dari ${L.reason} karakter`}><textarea className="textarea" rows={3} {...field("reason")} value={draft.reason} maxLength={L.reason} onChange={event => change(() => ({ reason: event.target.value }))} /></Field>

        <section className={css.box} aria-labelledby={`${id}-info`}>
          <h3 className={css.boxTitle} id={`${id}-info`}>Yang perlu diketahui</h3>
          {draft.facts.length > 0 && <ol className={css.rows} aria-label="Daftar info">{draft.facts.map((fact, index) => <li key={index} className={css.row}>
            <div className={css.words}>
              <div className={css.wide}><Field {...row(`facts.${index}.label`)} label={`Judul info ${index + 1}`}><input className="input" {...field(`facts.${index}.label`)} value={fact.label} maxLength={L.factLabel} placeholder="mis. Jam buka" onChange={event => change(old => ({ facts: replaced(old.facts, index, { label: event.target.value }) }))} /></Field></div>
              <div className={css.wide}><Field {...row(`facts.${index}.value`)} label={`Isi info ${index + 1}`}><textarea className="textarea" rows={2} {...field(`facts.${index}.value`)} value={fact.value} maxLength={L.factValue} onChange={event => change(old => ({ facts: replaced(old.facts, index, { value: event.target.value }) }))} /></Field></div>
            </div>
            <Moves said={fact.label.trim() || `info ${index + 1}`} index={index} count={draft.facts.length} onMove={by => change(old => ({ facts: moveItem(old.facts, index, by) }))} onRemove={() => remove(`${fact.label.trim() || "Info"} dihapus.`, old => ({ facts: without(old.facts, index) }))} />
          </li>)}</ol>}
          {draft.facts.length < L.facts ? <button type="button" className={isi.textButton} onClick={() => change(old => ({ facts: [...old.facts, { label: "", value: "" }] }))}><Plus size={18} aria-hidden />Tambah info</button> : <p className={isi.hint}>{`Paling banyak ${L.facts} info.`}</p>}
        </section>

        <section className={css.box} aria-labelledby={`${id}-foto`}>
          <h3 className={css.boxTitle} id={`${id}-foto`}>Foto</h3>
          {photoList("photos", draft.photos, L.photos, next => old => ({ photos: next(old.photos) }))}
        </section>

        {venue.hotel && <section className={css.parts} aria-labelledby={`${id}-hotel`}>
          <h3 className={css.boxTitle} id={`${id}-hotel`}>Isi halaman Info hotel</h3>
          <p className={isi.note}>Buka satu bagian untuk mengubah isinya. Lantai atau letak yang kosong tidak tampil. Denah bisa ditambahkan sebagai bagian baru yang hanya berisi foto.</p>
          {draft.sections.map(part)}
          {draft.sections.length < L.sections && <div><ConsoleButton icon={<Plus size={16} aria-hidden />} onClick={() => { const key = `bagian-${crypto.randomUUID().slice(0, 8)}`; change(old => ({ sections: [...old.sections, { id: key, title: "", note: null, items: [], photos: [] }] })); setOpen(old => new Set([...old, key])); }}>Tambah bagian</ConsoleButton></div>}
        </section>}

        <details className={css.part} open={open.has("agenda")} onToggle={event => { const shown = event.currentTarget.open; setOpen(old => { if (old.has("agenda") === shown) return old; const next = new Set(old); if (shown) next.add("agenda"); else next.delete("agenda"); return next; }); }}>
          <summary><span><strong>Nama lain di Agenda</strong><small>{draft.aliases.length ? `${draft.aliases.length} nama` : "Belum ada"}</small></span><ChevronDown size={20} aria-hidden /></summary>
          <div className={css.partBody}>
            <Field {...row("aliases")} label="Satu nama per baris" optional hint="Cerita ini muncul di sesi Agenda yang tempatnya ditulis persis dengan nama tempat atau salah satu nama di sini.">
              <textarea className="textarea" rows={4} {...field("aliases")} value={draft.aliases.join("\n")} onChange={event => change(() => ({ aliases: event.target.value.split("\n") }))} />
            </Field>
            {Object.entries(problems).filter(([path]) => path.startsWith("aliases.")).slice(0, 1).map(([path, text]) => <p key={path} className={isi.error}>{text}</p>)}
          </div>
        </details>
      </div>
    </Sheet>
  </SheetError.Provider>;
}
