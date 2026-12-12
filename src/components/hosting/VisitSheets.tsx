"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ImagePlus, MessageCircle, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { Choices, Group, RowInfo, Segmented, Sheet } from "@/components/hr/ui";
import fields from "@/components/hr/absen.module.css";
import app from "@/components/hr/app.module.css";
import {
  DEFAULT_PLACE, GUEST_STATES, MAX_GUESTS, stateCounts, TV_DESIGN_WORD, tvOf, tvTimes, TV_THANKS_CHOICES, sayThanksMin, type TvDesign, type TvSetting, MODE_NOUN, arrivalMessage, gaMessage, gaMissing, gaTarget, isGaGroup, MINISITE_HINT, MINISITE_WORD, PROTOTYPE_TODAY, draftMissing, inviteMessage, parsePeople, sayDay, sayTimes, visitFromDraft, waLink, waNumber, type Draft, type Minisite, type DraftGuest, type FirstVisit, type Guest, type GuestMode, type Visit,
} from "@/lib/hosting/visit";
import { NO_DETAILS, SECTIONS, type DetailKey, type Details, type HostingOptions, type Section } from "@/lib/hosting/fields";
import { carriedWords, guestKey, knownHistory, knownLine, mergeCarry, suggestGuests, type KnownGuest } from "@/lib/hosting/directory";
import { copyText } from "@/lib/hosting/download";
import { CardPhotos } from "./CardPhotos";
import { mealChoices, type MealOption } from "@/lib/hosting/meals";
import { PlaceChips, VenuePicker, type RoomsLoader } from "./VenuePicker";
import { fitPhoto } from "@/lib/hosting/photo-fit";
import { photoAddressesOf } from "@/lib/hosting/photo-store";
import { errorText } from "@/components/pra-wam/api";
import type { PhotoUpload } from "./sync";
import { CARD_LAYOUT_WORD, CARD_LAYOUTS, TV_THEMES, TV_THEME_HINT, TV_THEME_WORD, type CardLayout, type TvTheme } from "@/lib/hosting/card";
import { MinisiteDetailBody, MinisitePicker, type PreviewEvent } from "./MinisitePicker";
import css from "./hosting.module.css";
import { GuestStatus } from "./status";
import { SwitchRow } from "./SwitchRow";
import { TV_SCREEN_WORD, TvSlideFrame, type TvScreen } from "./TvSlides";

/*
 * Hosting's sheets (8 Dec 2026): a new visit (the event and the guests on one screen, then the
 * send step), changing the event, adding one guest, and the optional extras. Each is a sheet like
 * WG People's forms: Batal on the left, one action on the right once it can be done.
 */

const PHOTO_MOST = 5 * 1024 * 1024;
/** What the real app takes before it fits the photo: it is made light here first. */
const PHOTO_MOST_SERVER = 12 * 1024 * 1024;
type Event = Pick<Draft, "title" | "date" | "time" | "endTime" | "place" | "pic">;

/** `short` leaves out Tempat and Penanggung jawab (the office and the maker are filled in already). */
function EventFields({ value, onChange, short = false }: { value: Event; onChange(next: Event): void; short?: boolean }) {
  const set = (patch: Partial<Event>) => onChange({ ...value, ...patch });
  return <>
    <label className={fields.field}><span>Nama kunjungan<Req /></span>
      <input type="text" value={value.title} maxLength={120} required placeholder="Kunjungan PT Maju Bersama" onChange={event => set({ title: event.target.value })} /></label>
    <label className={fields.field}><span>Tanggal<Req /></span>
      <input type="date" value={value.date} required onChange={event => set({ date: event.target.value })} /></label>
    <div className={fields.dates}>
      <label className={fields.field}><span>Jam mulai<Req /></span>
        <input type="time" value={value.time} required onChange={event => set({ time: event.target.value })} /></label>
      <label className={fields.field}><span>Jam selesai</span>
        <input type="time" value={value.endTime} onChange={event => set({ endTime: event.target.value })} /></label>
    </div>
    {!short && <>
      <label className={fields.field}><span>Tempat</span>
        <input type="text" value={value.place} maxLength={120} onChange={event => set({ place: event.target.value })} /></label>
      <label className={fields.field}><span>Penanggung jawab</span>
        <input type="text" value={value.pic} maxLength={80} onChange={event => set({ pic: event.target.value })} /></label>
    </>}
  </>;
}

/** The fields of one guest: a person (name, number) or a company (company, contact number, contact name, how many people; the last two optional). */
function GuestFields({ mode, value, onChange, hintId, suggestions = [], onSuggest }: { mode: GuestMode; value: DraftGuest; onChange(next: DraftGuest): void; hintId: string; suggestions?: KnownGuest[]; onSuggest?(guest: KnownGuest): void }) {
  const company = mode === "perusahaan", bad = wrong(value.phone);
  return <>
    <label className={fields.field}><span>{company ? "Nama perusahaan" : "Nama"}<Req /></span>
      <input type="text" value={value.name} maxLength={80} required placeholder={company ? "PT Maju Bersama" : "Bapak Andi Wijaya"} onChange={event => onChange({ ...value, name: event.target.value })} /></label>
    {suggestions.length > 0 && <ul className={css.suggest} aria-label={company ? "Perusahaan yang pernah berkunjung" : "Tamu yang pernah berkunjung"}>
      {suggestions.map(known => <li key={known.key}><button type="button" onClick={() => {
        onChange({ ...value, name: known.name, phone: known.phone, position: known.position, ...(company ? { contact: known.contact, people: known.people ? String(known.people) : "" } : {}) });
        onSuggest?.(known);
      }}><strong>{known.name}</strong><span>{[knownLine(known), knownHistory(known)].filter(Boolean).join(" · ")}</span><em>Pakai data ini</em></button></li>)}
    </ul>}
    {!company && <label className={fields.field}><span>Jabatan dan perusahaan</span>
      <input type="text" value={value.position ?? ""} maxLength={120} placeholder="Manager, PT Maju" onChange={event => onChange({ ...value, position: event.target.value })} /></label>}
    <div className={css.fieldWrap}>
      <label className={fields.field}><span>{company ? "Nomor WhatsApp kontak" : "Nomor WhatsApp"}<Req /></span>
        <input type="tel" inputMode="tel" value={value.phone} maxLength={24} required placeholder="0812 3456 7890" onChange={event => onChange({ ...value, phone: event.target.value })}
          aria-invalid={bad ? true : undefined} aria-describedby={bad ? hintId : undefined} /></label>
      {bad && <small id={hintId} className={fields.fieldHint}>Nomor HP dengan awalan 08 atau +62.</small>}
    </div>
    {company && <div className={fields.dates}>
      <label className={fields.field}><span>Nama kontak</span>
        <input type="text" value={value.contact ?? ""} maxLength={80} placeholder="Ibu Rina" onChange={event => onChange({ ...value, contact: event.target.value })} /></label>
      <label className={fields.field}><span>Jumlah orang<Req /></span>
        <input type="number" inputMode="numeric" min={1} max={500} required value={value.people ?? ""} placeholder="6" onChange={event => onChange({ ...value, people: event.target.value.replace(/\D/g, "").slice(0, 3) })} /></label>
    </div>}
  </>;
}

const wrong = (phone: string) => phone.trim() !== "" && !waNumber(phone);
/** A required field's mark (12 Dec 2026): a small red asterisk after the label; the field itself says required to a screen reader. */
export const Req = () => <span className={css.req} aria-hidden>*</span>;

export const Bar = ({ disabled, onClick, children }: { disabled?: boolean; onClick(): void; children: ReactNode }) =>
  <button type="button" className={`${app.barText} ${app.barStrong}`} disabled={disabled} onClick={onClick}>{children}</button>;

/** The send button of one guest: opens WhatsApp with the message ready; the guest counts as sent once it is tapped. */
export function SendLink({ visit, guest, onSent }: { visit: Visit; guest: Guest; onSent(guestId: string): void }) {
  const href = waLink(visit, guest);
  if (!href) return <span className={css.small}>Nomor belum benar</span>;
  const again = guest.state !== "belum";
  return <a className={again ? `${css.send} ${css.sendQuiet}` : css.send} href={href} target="_blank" rel="noopener noreferrer"
    aria-label={`${again ? "Kirim ulang" : "Kirim"} ke ${guest.name} lewat WhatsApp`} onClick={() => onSent(guest.id)}>
    <MessageCircle size={16} aria-hidden />{again ? "Ulang" : "Kirim"}
  </a>;
}

/** A guest's name and status as a row of a list (the status is always a word). */
export function GuestRow({ guest, trailing }: { guest: Guest; trailing?: ReactNode }) {
  return <RowInfo title={guest.name} trailing={trailing}
    sub={<span className={css.subStack}><span>{[guest.contact, guest.people ? `${guest.people} orang` : null, guest.phone].filter(Boolean).join(" · ")}</span>
      <GuestStatus state={guest.state} /></span>} />;
}

/**
 * Everyone of a visit in a dialog (8 Dec 2026): each guest with their status, the send button and
 * the rest of the actions; the visit's page shows only the total. Its maker can add one more.
 */
export function GuestsSheet({ visit, canEdit, onSent, onMore, onAdd, onClose }: {
  visit: Visit; canEdit: boolean; onSent(visitId: string, guestId: string): void; onMore(guestId: string): void; onAdd(): void; onClose(): void;
}) {
  const counts = stateCounts(visit);
  const noun = MODE_NOUN[visit.mode];
  return <Sheet title={`${noun} (${visit.guests.length})`} lead={{ kind: "close", onClick: onClose }} action={canEdit && visit.guests.length < MAX_GUESTS ? <Bar onClick={onAdd}>Tambah</Bar> : undefined}>
    {visit.guests.length === 0
      ? <p className={css.small}>Belum ada {noun.toLowerCase()}. {canEdit ? "Tekan Tambah, lalu kirim undangannya." : ""}</p>
      : <>
        <div className={css.pills}>{GUEST_STATES.filter(state => counts[state] > 0).map(state => <GuestStatus key={state} state={state} count={counts[state]} />)}</div>
        <Group>{visit.guests.map(guest => <GuestRow key={guest.id} guest={guest} trailing={canEdit
          ? <span className={css.trail}><SendLink visit={visit} guest={guest} onSent={guestId => onSent(visit.id, guestId)} />
            <button type="button" className={css.more} aria-label={`Lainnya untuk ${guest.name}`} onClick={() => onMore(guest.id)}><MoreHorizontal size={20} aria-hidden /></button></span>
          : undefined} />)}</Group>
      </>}
  </Sheet>;
}

/** What the invitation page of an existing visit is: how it looks, what is on it, and the message the guest gets. */
export function InvitePageSheet({ visit, onClose }: { visit: Visit; onClose(): void }) {
  const guest = visit.guests[0] ?? { id: "contoh", name: "Bapak/Ibu", phone: "0812 0000 0000", state: "belum" as const };
  const event: PreviewEvent = { title: visit.title, date: visit.date, time: visit.time, endTime: visit.endTime, place: visit.place };
  return <Sheet title={MINISITE_WORD[visit.minisite]} lead={{ kind: "close", onClick: onClose }}>
    <MinisiteDetailBody kind={visit.minisite} event={event} message={inviteMessage(visit, guest)}
      note={visit.minisite === "tidak" ? "Tamu hanya menerima pesan WhatsApp ini." : "Contoh untuk tamu pertama. Setiap tamu mendapat linknya sendiri."} />
  </Sheet>;
}

/** The steps of a hosting request (12 Dec 2026, owner's flow): the guests first, the summary and Submit last; WhatsApp only after it. */
const STEPS = ["Tamu", "Pendamping dan tujuan", "Detail kunjungan", "Preferensi tamu", "Saran ruangan", "Ringkasan"] as const;
const OPTIONAL_STEPS = new Set([3, 4, 5]);

function Stepper({ at }: { at: number }) {
  const box = useRef<HTMLDivElement>(null);
  // A new step starts at its top (the sheet keeps its own scroll).
  useEffect(() => { box.current?.scrollIntoView({ block: "start" }); }, [at]);
  return <div ref={box} className={css.stepper} aria-label={`Langkah ${at} dari ${STEPS.length}: ${STEPS[at - 1]}`}>
    <ol className={css.stepDots} aria-hidden>{STEPS.map((name, index) =>
      <li key={name} data-state={index + 1 < at ? "done" : index + 1 === at ? "now" : undefined}>{index + 1}</li>)}</ol>
    <p className={css.stepText}>Langkah {at} dari {STEPS.length} · <strong>{STEPS[at - 1]}</strong>{OPTIONAL_STEPS.has(at) && <span className={css.optional}>Opsional</span>}</p>
  </div>;
}

export type NewExtras = Pick<Extras, "purpose" | "meal" | "mealNote" | "companions" | "firstVisit" | "company">;

export function NewVisitSheet({ me, known, created, meals, options, rooms, onCreate, onSent, onClose, onOpen }: {
  me: string; known: KnownGuest[]; created: Visit | null; meals: readonly MealOption[]; options: HostingOptions; rooms: RoomsLoader;
  onCreate(draft: Draft, extras: NewExtras, details: Details): void; onSent(visitId: string, guestId: string): void; onClose(): void; onOpen(id: string): void;
}) {
  const [step, setStep] = useState(1);
  const [event, setEvent] = useState<Event>({ title: "", date: "", time: "10:00", endTime: "", place: DEFAULT_PLACE, pic: me });
  const [mode, setMode] = useState<GuestMode>("orang");
  const [guests, setGuests] = useState<DraftGuest[]>([{ name: "", phone: "" }]);
  const [editDefaults, setEditDefaults] = useState(false);
  const [minisite, setMinisite] = useState<Minisite>("panduan");
  // The choice read in full (a screen of its own, the form behind it keeps what was typed).
  const [detail, setDetail] = useState<Minisite | null>(null);
  // Guests picked from earlier visits: what is known about them is carried into this visit (only while they are still in the form).
  const [picked, setPicked] = useState<KnownGuest[]>([]);
  const [extras, setExtras] = useState<NewExtras>({ purpose: "", meal: "tidak", mealNote: "", companions: "", firstVisit: "", company: "" });
  const [details, setDetails] = useState<Details>(NO_DETAILS);
  const [sending, setSending] = useState(false);
  const taken = new Set(guests.filter(guest => guest.phone.trim()).map(guest => guestKey(mode, guest.phone, guest.name)));
  const carry = mergeCarry(picked.filter(known => taken.has(known.key)).map(known => known.carry));
  const carried = carry ? carriedWords(carry) : [];
  const draft: Draft = { ...event, mode, minisite, guests, carry };
  const noun = MODE_NOUN[mode];
  const missing = draftMissing(draft);
  const setGuest = (index: number, next: DraftGuest) => setGuests(list => list.map((guest, at) => at === index ? next : guest));
  const setExtra = (patch: Partial<NewExtras>) => setExtras(current => ({ ...current, ...patch }));
  const setDetail1 = (key: DetailKey, value: string) => setDetails(current => ({ ...current, [key]: value }));
  // What a returning guest's earlier visits already say fills the later steps, unless they were typed already.
  const merged: Details = { ...details, ...Object.fromEntries(Object.entries(carry?.details ?? {}).filter(([key, value]) => value && !details[key as DetailKey])) };
  const company = extras.company || carry?.company || "";
  const firstVisit = extras.firstVisit || carry?.firstVisit || "";
  // A stand-in visit from what is typed so far: the room picker reads its day and hours.
  const sketch = visitFromDraft({ ...draft, title: event.title || "Kunjungan", date: event.date || PROTOTYPE_TODAY, guests: guests.filter(guest => guest.name.trim()).length ? guests : [{ name: "Tamu", phone: "0812 0000 0000" }] }, me);
  const stepMissing = step === 1 ? missing : step === 2 ? [...(extras.companions.trim() ? [] : ["pendamping"]), ...(extras.purpose.trim() ? [] : ["tujuan kunjungan"])] : [];
  const section = (id: Section["id"]) => SECTIONS.find(item => item.id === id)!;
  const submit = () => {
    if (sending || missing.length) return;
    setSending(true);
    const clean = Object.fromEntries(Object.entries(merged).map(([key, value]) => [key, value.trim()])) as Details;
    onCreate(draft, { ...extras, company: company.trim(), firstVisit, purpose: extras.purpose.trim(), companions: extras.companions.trim(), mealNote: extras.mealNote.trim() }, clean);
    window.setTimeout(() => setSending(false), 4000);
  };

  const preview: PreviewEvent = { title: event.title, date: event.date, time: event.time, endTime: event.endTime, place: event.place };
  if (detail) {
    // The message as the first guest would get it, from what is typed so far (a stand-in name and date where it is still empty).
    const sample = visitFromDraft({ ...draft, minisite: detail, title: event.title || "Nama kunjungan", date: event.date || PROTOTYPE_TODAY, guests: [{ name: guests[0]?.name.trim() || "Bapak/Ibu", phone: "0812 0000 0000", contact: guests[0]?.contact, people: guests[0]?.people }], carry: undefined }, me);
    return <Sheet title={MINISITE_WORD[detail]} step={`minisite-${detail}`} lead={{ kind: "back", onClick: () => setDetail(null) }}>
      <MinisiteDetailBody kind={detail} event={preview} message={inviteMessage(sample, sample.guests[0])} />
    </Sheet>;
  }
  if (created) {
    const unsent = created.guests.filter(guest => guest.state === "belum").length;
    return <Sheet title="Request terkirim" step="dibuat" lead={{ kind: "close", onClick: onClose }}>
      <p className={css.small}>Kunjungan sudah tersimpan. Sekarang kirim undangan ke tiap tamu lewat WhatsApp; pesannya sudah siap.</p>
      <Group label={MODE_NOUN[created.mode]}>{created.guests.map(guest =>
        <GuestRow key={guest.id} guest={guest} trailing={<SendLink visit={created} guest={guest} onSent={guestId => onSent(created.id, guestId)} />} />)}</Group>
      <p className={css.small} aria-live="polite">{unsent === 0 ? `Semua ${MODE_NOUN[created.mode].toLowerCase()} sudah dikirimi undangan.` : `${unsent} ${MODE_NOUN[created.mode].toLowerCase()} belum dikirimi. Bisa nanti dari halaman kunjungan.`}</p>
      <div className={css.wizardFoot}><button type="button" className={css.wizardNext} onClick={() => onOpen(created.id)}>Lihat kunjungan</button></div>
    </Sheet>;
  }

  const go = (to: number) => setStep(to);
  const summary: { at: number; title: string; value: string }[] = [
    { at: 1, title: "Kunjungan", value: [event.title.trim(), event.date && `${sayDay(event.date)}, ${sayTimes(event.time, event.endTime)}`].filter(Boolean).join(" · ") },
    { at: 1, title: noun, value: guests.filter(guest => guest.name.trim()).map(guest => guest.people ? `${guest.name.trim()} (${guest.people} orang)` : guest.name.trim()).join(", ") },
    { at: 1, title: "Halaman undangan", value: MINISITE_WORD[minisite] },
    { at: 2, title: "Pendamping dan tujuan", value: [extras.companions.trim(), extras.purpose.trim()].filter(Boolean).join(" · ") },
    { at: 2, title: "Konsumsi", value: [meals.find(meal => meal.key === extras.meal)?.name, extras.mealNote.trim()].filter(Boolean).join(" · ") },
    { at: 3, title: "Detail kunjungan", value: [company, firstVisit === "ya" ? "pertama kali datang" : firstVisit === "tidak" ? "pernah datang" : "", merged.relation].filter(Boolean).join(" · ") || "Tidak diisi" },
    { at: 4, title: "Preferensi tamu", value: [merged.preferences, merged.personal, merged.comfort].filter(Boolean).join(" · ") || "Tidak diisi" },
    { at: 5, title: "Saran ruangan", value: [merged.venue, merged.logistics].filter(Boolean).join(" · ") || "Tidak diisi" },
  ];

  return <Sheet title="Request hosting" step={`langkah-${step}`} lead={{ kind: "cancel", onClick: onClose }}>
    <Stepper at={step} />
    {step === 1 && <>
      <h3 className={css.sectionTitle}>Data kunjungan</h3>
      {editDefaults
        ? <EventFields value={event} onChange={setEvent} />
        : <>
          <EventFields short value={event} onChange={setEvent} />
          <p className={css.defaults}><span><strong>{event.place || DEFAULT_PLACE}</strong> · PIC <strong>{event.pic || me}</strong></span>
            <button type="button" className={css.textButton} onClick={() => setEditDefaults(true)}>Ubah</button></p>
        </>}
      <h3 className={css.sectionTitle}>Tamu</h3>
      <div className={css.guestsCard}>
        <Segmented<GuestMode> label="Cara mengisi tamu" value={mode} onChange={setMode} options={[{ value: "orang", label: "Per tamu" }, { value: "perusahaan", label: "Per perusahaan" }]} />
        <p className={css.small}>{mode === "orang" ? "Tiap tamu mendapat undangan sendiri." : "Satu undangan per perusahaan, dikirim ke satu kontak untuk rombongannya."}</p>
        {guests.map((guest, index) => <div key={index} className={css.guestBlock}>
          <div className={css.guestHead}><span>{noun} {index + 1}</span>
            {guests.length > 1 && <button type="button" className={`${css.textButton} ${css.textDanger}`} onClick={() => setGuests(list => list.filter((_, at) => at !== index))}>Hapus</button>}</div>
          <GuestFields mode={mode} value={guest} hintId={`nomor-${index}`} onChange={next => setGuest(index, next)}
            suggestions={suggestGuests(known, guest.name, mode, taken)} onSuggest={pick => setPicked(list => [...list.filter(other => other.key !== pick.key), pick])} />
        </div>)}
        <button type="button" className={css.addGuest} disabled={guests.length >= MAX_GUESTS} onClick={() => setGuests(list => [...list, { name: "", phone: "" }])}>
          <Plus size={18} aria-hidden />{guests.length >= MAX_GUESTS ? `Paling banyak ${MAX_GUESTS}` : `Tambah ${noun.toLowerCase()}`}
        </button>
      </div>
      <section className={css.inviteCard} aria-labelledby="halaman-undangan">
        <h3 id="halaman-undangan" className={css.inviteTitle}>Halaman undangan</h3>
        <MinisitePicker value={minisite} onChange={setMinisite} event={preview} onDetail={setDetail} />
        <p className={css.small}><strong>{MINISITE_WORD[minisite]}.</strong> {MINISITE_HINT[minisite]}</p>
      </section>
      {carried.length > 0 && <p className={css.carried} role="status">Dari kunjungan sebelumnya sudah terisi: {carried.join(", ")}. Bisa diubah di langkah berikutnya.</p>}
    </>}
    {step === 2 && <>
      <CompanionFields value={extras} onChange={setExtra} />
      <MealFields value={extras} onChange={setExtra} current="" meals={meals} />
    </>}
    {step === 3 && <>
      <p className={css.small}>Membantu tim GA menyiapkan sambutan yang pas. Lewati kalau belum tahu.</p>
      {mode === "orang" && <label className={fields.field}><span>Perusahaan tamu</span>
        <input type="text" value={company} maxLength={120} placeholder="PT Maju Bersama" onChange={change => setExtra({ company: change.target.value })} /></label>}
      <FirstVisitField value={firstVisit} onChange={value => setExtra({ firstVisit: value })} />
      <SectionFields visit={sketch} section={section("latar")} details={merged} set={setDetail1} options={options} rooms={rooms} />
    </>}
    {step === 4 && <>
      <p className={css.small}>{section("selera").lead}</p>
      <SectionFields visit={sketch} section={section("selera")} details={merged} set={setDetail1} options={options} rooms={rooms} />
    </>}
    {step === 5 && <>
      <p className={css.small}>Saran saja; tim GA yang menentukan ruangannya.</p>
      <SectionFields visit={sketch} section={section("ruang")} details={merged} set={setDetail1} options={options} rooms={rooms} />
    </>}
    {step === 6 && <>
      <p className={css.small}>Periksa sekali lagi sebelum dikirim. Undangan WhatsApp dikirim setelah ini.</p>
      <Group>{summary.map(row => <div key={row.title} className={css.summaryRow}>
        <span><strong>{row.title}</strong><small>{row.value || "Belum diisi"}</small></span>
        <button type="button" className={css.textButton} onClick={() => go(row.at)}>Ubah</button>
      </div>)}</Group>
    </>}
    {stepMissing.length > 0 && <p className={css.small} aria-live="polite">Masih perlu: {stepMissing.join(", ")}.</p>}
    <div className={css.wizardFoot}>
      {step > 1 && <button type="button" className={css.wizardBack} onClick={() => go(step - 1)}>Kembali</button>}
      {OPTIONAL_STEPS.has(step) && <button type="button" className={css.wizardBack} onClick={() => go(step + 1)}>Lewati</button>}
      {step < STEPS.length
        ? <button type="button" className={css.wizardNext} disabled={stepMissing.length > 0} onClick={() => go(step + 1)}>Lanjut</button>
        : <button type="button" className={css.wizardNext} disabled={missing.length > 0 || sending} onClick={submit}>{sending ? "Mengirim…" : "Submit request"}</button>}
    </div>
  </Sheet>;
}

export function EditEventSheet({ visit, onSave, onClose }: { visit: Visit; onSave(event: Event): void; onClose(): void }) {
  const [event, setEvent] = useState<Event>({ title: visit.title, date: visit.date, time: visit.time, endTime: visit.endTime, place: visit.place, pic: visit.pic });
  const ready = event.title.trim() !== "" && event.date !== "" && event.time !== "";
  return <Sheet title="Ubah acara" lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={!ready} onClick={() => onSave(event)}>Simpan</Bar>}>
    <EventFields value={event} onChange={setEvent} />
    {visit.guests.some(guest => guest.state !== "belum") && <p className={css.small}>Tamu yang sudah dikirimi tidak otomatis tahu perubahan ini. Kirim ulang dari halaman kunjungan.</p>}
  </Sheet>;
}

export function AddGuestSheet({ mode, known, taken, onSave, onClose }: { mode: GuestMode; known: KnownGuest[]; taken: ReadonlySet<string>; onSave(guest: DraftGuest): void; onClose(): void }) {
  const [guest, setGuest] = useState<DraftGuest>({ name: "", phone: "" });
  const ready = guest.name.trim() !== "" && waNumber(guest.phone) !== null && (mode !== "perusahaan" || parsePeople(guest.people) !== undefined);
  return <Sheet title={`Tambah ${MODE_NOUN[mode].toLowerCase()}`} lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={!ready} onClick={() => onSave(guest)}>Tambah</Bar>}>
    <GuestFields mode={mode} value={guest} hintId="nomor-baru" onChange={setGuest} suggestions={suggestGuests(known, guest.name, mode, taken)} />
  </Sheet>;
}

export type Extras = { purpose: string; meal: string; mealNote: string; companions: string; firstVisit: FirstVisit; company: string };
/** `meals`: the options GA/HR keep (10 Dec 2026), each shown with the line that says what it is. */
export function ExtrasSheet({ visit, meals, onSave, onClose }: { visit: Visit; meals: readonly MealOption[]; onSave(extras: Extras): void; onClose(): void }) {
  const [extras, setExtras] = useState<Extras>({ purpose: visit.purpose, meal: visit.meal, mealNote: visit.mealNote, companions: visit.companions, firstVisit: visit.firstVisit, company: visit.company });
  const set = (patch: Partial<Extras>) => setExtras(current => ({ ...current, ...patch }));
  return <Sheet title="Tambahan" lead={{ kind: "cancel", onClick: onClose }} action={<Bar onClick={() => onSave({ ...extras, purpose: extras.purpose.trim(), mealNote: extras.mealNote.trim(), companions: extras.companions.trim(), company: extras.company.trim() })}>Simpan</Bar>}>
    <p className={css.small}>Yang ditanyakan tim GA untuk menyiapkan kunjungan.</p>
    {visit.mode === "orang" && <label className={fields.field}><span>Perusahaan tamu</span>
      <input type="text" value={extras.company} maxLength={120} placeholder="PT Maju Bersama" onChange={event => set({ company: event.target.value })} /></label>}
    <CompanionFields value={extras} onChange={set} />
    <FirstVisitField value={extras.firstVisit} onChange={firstVisit => set({ firstVisit })} />
    <MealFields value={extras} onChange={set} current={visit.meal} meals={meals} />
  </Sheet>;
}

/** The fields of one detail section (fields.ts), with the room picked from the floor plan where HR/GA ticked rooms. */
function SectionFields({ visit, section, details, set, options, rooms }: { visit: Visit; section: Section; details: Details; set(key: DetailKey, value: string): void; options: HostingOptions; rooms: RoomsLoader }) {
  return <>{section.fields.map(field => {
    const choices = field.choices ? options[field.choices] : [];
    const fromPlan = field.choices === "venues" && options.venueRooms.length > 0;
    return <div key={field.key} className={css.fieldWrap}>
      {field.kind === "area"
        ? <label className={css.textarea}><span>{field.label}</span>
          <textarea value={details[field.key]} maxLength={400} placeholder={field.hint} onChange={event => set(field.key, event.target.value)} /></label>
        : <label className={fields.field}><span>{field.label}</span>
          <input type="text" value={details[field.key]} maxLength={160} placeholder={field.hint} onChange={event => set(field.key, event.target.value)} /></label>}
      {fromPlan
        ? <VenuePicker visit={visit} ids={options.venueRooms} venues={choices} value={details[field.key]} onPick={name => set(field.key, name)} load={rooms} />
        : <PlaceChips places={choices} value={details[field.key]} onPick={name => set(field.key, name)} label={`Pilihan ${field.label.toLowerCase()}`} />}
    </div>;
  })}</>;
}

/** Who comes along and why (required in the request since 12 Dec 2026: GA asks for both). */
function CompanionFields({ value, onChange }: { value: Pick<Extras, "companions" | "purpose">; onChange(patch: Partial<Extras>): void }) {
  return <>
    <label className={fields.field}><span>Pendamping tamu<Req /></span>
      <input type="text" value={value.companions} maxLength={160} required placeholder="2 orang panitia (Enggar dan Esti)" onChange={event => onChange({ companions: event.target.value })} /></label>
    <label className={css.textarea}><span>Tujuan kunjungan<Req /></span>
      <textarea value={value.purpose} maxLength={400} required placeholder="Membahas kerja sama acara akhir tahun" onChange={event => onChange({ purpose: event.target.value })} /></label>
  </>;
}
/** "Kunjungan pertama" asked as a question (12 Dec 2026): a guest coming for the first time gets GA's welcome and an office tour. */
function FirstVisitField({ value, onChange }: { value: FirstVisit; onChange(next: FirstVisit): void }) {
  return <div className={css.fieldWrap}>
    <span className={css.groupLabel} aria-hidden>Pertama kali ke kantor Werkudara?</span>
    <Segmented<FirstVisit> label="Pertama kali ke kantor Werkudara?" value={value} onChange={onChange}
      options={[{ value: "ya", label: "Ya" }, { value: "tidak", label: "Pernah datang" }, { value: "", label: "Belum tahu" }]} />
    <small className={css.small}>Tamu yang baru pertama datang disambut dan diajak keliling kantor oleh tim GA.</small>
  </div>;
}
function MealFields({ value, onChange, current, meals }: { value: Pick<Extras, "meal" | "mealNote">; onChange(patch: Partial<Extras>): void; current: string; meals: readonly MealOption[] }) {
  return <>
    <Choices<string> label="Konsumsi" name="makanan" value={value.meal} onChange={meal => onChange({ meal })}
      options={mealChoices(current, meals).map(meal => ({ value: meal.key, label: meal.name, sub: meal.description || undefined }))} />
    <label className={fields.field}><span>Catatan konsumsi</span>
      <input type="text" value={value.mealNote} maxLength={160} placeholder="Tidak pedas, 1 vegetarian" onChange={event => onChange({ mealNote: event.target.value })} /></label>
  </>;
}

/**
 * One section of the longer detail (fields.ts): every field optional, short answers can be picked from the list GA/HR keeps.
 * The room (10 Dec 2026) is picked from the floor plan's rooms HR/GA ticked, with their state at the visit's hours (`rooms` loads them).
 */
export function DetailSheet({ visit, section, options, rooms, onSave, onClose }: { visit: Visit; section: Section; options: HostingOptions; rooms: RoomsLoader; onSave(details: Details): void; onClose(): void }) {
  const [details, setDetails] = useState<Details>(visit.details);
  const set = (key: DetailKey, value: string) => setDetails(current => ({ ...current, [key]: value }));
  const clean = () => Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value.trim()])) as Details;
  return <Sheet title={section.title} lead={{ kind: "cancel", onClick: onClose }} action={<Bar onClick={() => onSave(clean())}>Simpan</Bar>}>
    <p className={css.small}>{section.lead} Semua opsional; yang kosong ditulis “-” di pesan untuk GA.</p>
    <SectionFields visit={visit} section={section} details={details} set={set} options={options} rooms={rooms} />
  </Sheet>;
}

/** The short message to GA, shown first and sent by the person. With a group set in Admin the button opens that group (the text is copied first, a group link cannot carry it); without one WhatsApp opens with the text ready and the sender picks the group. */
export function GaSheet({ visit, gaGroup, onSent, onClose, onSay }: { visit: Visit; gaGroup: string; onSent(): void; onClose(): void; onSay(text: string): void }) {
  const missing = gaMissing(visit);
  const group = isGaGroup(gaGroup);
  const go = (text: string, done: string) => () => {
    if (group) void copyText(text).then(ok => onSay(ok ? `${done} Pesan sudah disalin, tempel di grup GA.` : "Tempel pesannya di grup GA. Pesan tidak bisa disalin otomatis."));
    else onSay(done);
  };
  const main = gaTarget(gaMessage(visit), gaGroup);
  const heads = gaTarget(arrivalMessage(visit), gaGroup);
  return <Sheet title="Info untuk GA" lead={{ kind: "close", onClick: onClose }}>
    <p className={css.small}>Pesan singkat ke GA. Detail lengkapnya dibaca GA di aplikasi Hosting lewat link di bawah pesan. {group ? "Tombol membuka grup GA, lalu tempel pesannya." : "Cek dulu, lalu pilih grup GA di WhatsApp."}</p>
    <pre className={css.message} aria-label="Pesan untuk GA">{gaMessage(visit)}</pre>
    {missing.length > 0 && <p className={css.warn} role="status">Belum diisi: {missing.join(", ")}. Boleh tetap dikirim, atau lengkapi dulu lewat Tambahan.</p>}
    <a className={css.cta} href={main.href} target="_blank" rel="noopener noreferrer" onClick={() => { onSent(); go(gaMessage(visit), "Info hosting dibuka di WhatsApp.")(); }}>
      <MessageCircle size={20} aria-hidden />{group ? (visit.gaSent ? "Buka grup GA lagi" : "Kirim ke grup GA") : visit.gaSent ? "Kirim ulang ke GA" : "Kirim ke GA lewat WhatsApp"}</a>
    <a className={css.ctaQuiet} href={heads.href} target="_blank" rel="noopener noreferrer" onClick={go(arrivalMessage(visit), "Kabar tamu dibuka di WhatsApp.")}>Kabari GA: tamu 10 menit lagi sampai</a>
  </Sheet>;
}

/**
 * The lobby TV for one visit: the welcome while the guests are in, the thank-you after. Each part
 * left empty is made automatically from the visit; the preview is the TV's own slide, live.
 */
/** `canPhoto`: the picture can be chosen here (the prototype keeps it in memory; the real app needs its own place for pictures, so it leaves it out for now). */
export function TvSheet({ visit, canPhoto = true, upload: send, onDiscard, onSave, onClose }: { visit: Visit; canPhoto?: boolean; upload?: PhotoUpload; /** Photos chosen here and not kept (the real app removes them from the server). */ onDiscard?(srcs: string[]): void; onSave(tv: Partial<TvSetting>): void; onClose(): void }) {
  // Every photo kept on the server while this sheet is open: what the saved screen does not use is given back when the sheet ends.
  const uploaded = useRef<string[]>([]);
  const upload: PhotoUpload | undefined = send && (async blob => { const kept = await send(blob); uploaded.current.push(kept.src); return kept; });
  const discard = (keep: readonly string[]) => { const gone = uploaded.current.filter(src => !keep.includes(src)); uploaded.current = []; if (gone.length) onDiscard?.(gone); };
  const [screen, setScreen] = useState<TvScreen>("sambutan");
  const [own, setOwn] = useState<Partial<TvSetting>>(visit.tv ?? {});
  const [photoError, setPhotoError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const auto = tvOf({ ...visit, tv: undefined });
  const live = tvOf({ ...visit, tv: own });
  const all = tvTimes({ ...visit, tv: own });
  const times = all[screen];
  const set = (patch: Partial<TvSetting>) => setOwn(current => ({ ...current, ...patch }));
  // The thanks is shown filled with the automatic words (12 Dec 2026); left as they are, nothing is stored, so it follows the default.
  const thanksTyped = own.thanks !== undefined && own.thanks.trim() !== auto.thanks ? own.thanks.trim() : undefined;
  const clean = (): Partial<TvSetting> => ({ design: own.design, name: own.name?.trim() || undefined, note: own.note?.trim() || undefined, thanks: thanksTyped || undefined, photo: own.photo || undefined, thanksOn: own.thanksOn, thanksMin: own.thanksMin, theme: own.theme, layout: own.layout, photos: own.photos?.length ? own.photos : undefined });
  const lengths = TV_THANKS_CHOICES.includes(live.thanksMin as (typeof TV_THANKS_CHOICES)[number]) ? [...TV_THANKS_CHOICES] : [live.thanksMin, ...TV_THANKS_CHOICES];
  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoError("Pilih berkas gambar (JPG, PNG, atau WebP)."); return; }
    if (file.size > (upload ? PHOTO_MOST_SERVER : PHOTO_MOST)) { setPhotoError(`Fotonya terlalu besar. Pilih yang di bawah ${upload ? 12 : 5} MB.`); return; }
    setPhotoError("");
    if (upload) {
      // The real app: fitted here (upright, light), then kept on the server, which fits it once more; the screen gets its address.
      setPhotoBusy(true);
      try {
        const kept = await upload((await fitPhoto(file)).blob);
        set({ photo: kept.src });
        if (kept.soft) setPhotoError("Fotonya agak kecil, hasilnya bisa kurang tajam di TV.");
      } catch (problem) { setPhotoError(errorText(problem)); } finally { setPhotoBusy(false); }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set({ photo: String(reader.result) });
    reader.readAsDataURL(file);
  };
  return <Sheet title="Layar TV" lead={{ kind: "cancel", onClick: () => { discard([]); onClose(); } }} action={<Bar onClick={() => { const tv = clean(); discard(photoAddressesOf(tv)); onSave(tv); }}>Simpan</Bar>}>
    <Segmented<TvScreen> label="Layar" value={screen} onChange={setScreen} options={(Object.keys(TV_SCREEN_WORD) as TvScreen[]).map(value => ({ value, label: TV_SCREEN_WORD[value] }))} />
    <TvSlideFrame visit={visit} screen={screen} tv={live} />
    {screen === "terima-kasih" && <>
      <SwitchRow label="Tampilkan kartu terima kasih" checked={live.thanksOn} onChange={thanksOn => set({ thanksOn })}
        hint={live.thanksOn ? `Tampil ${sayThanksMin(live.thanksMin)} setelah kunjungan selesai.` : "Tidak tampil. TV kembali ke tampilan biasa."} />
      {live.thanksOn && <span className={css.groupLabel} aria-hidden>Lama tampil</span>}
      {live.thanksOn && <Segmented<string> label="Lama tampil" value={String(live.thanksMin)} onChange={value => set({ thanksMin: Number(value) })}
        options={lengths.map(minutes => ({ value: String(minutes), label: sayThanksMin(minutes) }))} />}
    </>}
    {!(screen === "terima-kasih" && !live.thanksOn) && <p className={css.small}>Tampil di TV lobi {times.day}, pukul {times.range}{all.estimated && " (perkiraan, jam selesai belum diisi)"}. {screen === "terima-kasih" ? "TV berganti sendiri dari sambutan ke kartu ini begitu kunjungan selesai." : "Yang dikosongkan diisi otomatis dari kunjungan."}</p>}
    {/* What the card says, right under its preview: the name, the line under it (the company), and the thanks. Empty: the automatic value, shown faint. */}
    <label className={`${css.textarea} ${css.textareaShort}`}><span>Nama di layar</span>
      <textarea rows={2} value={own.name ?? ""} maxLength={80} placeholder={auto.name} onChange={event => set({ name: event.target.value })} /></label>
    {(screen === "sambutan" || live.theme !== "klasik") && <label className={`${css.textarea} ${css.textareaShort}`}><span>Perusahaan (di bawah nama)</span>
      <textarea rows={2} value={own.note ?? ""} maxLength={80} placeholder={auto.note || "Nama perusahaan"} onChange={event => set({ note: event.target.value })} /></label>}
    <p className={css.small}>Tekan Enter untuk memindah kata ke baris berikutnya di layar.</p>
    {screen === "terima-kasih" && <label className={css.textarea}><span>Ucapan terima kasih</span>
      <textarea value={own.thanks ?? auto.thanks} maxLength={240} onChange={event => set({ thanks: event.target.value })} /></label>}
    <span className={css.groupLabel} aria-hidden>Gaya kartu</span>
    <Segmented<TvTheme> label="Kartu" value={live.theme} onChange={theme => set({ theme })} options={TV_THEMES.map(value => ({ value, label: TV_THEME_WORD[value] }))} />
    <p className={css.small}>{TV_THEME_HINT[live.theme]}. Dipakai untuk sambutan dan terima kasih.</p>
    {live.theme !== "klasik" && <>
      <span className={css.groupLabel} aria-hidden>Tata letak</span>
      <Segmented<CardLayout> label="Tata letak" value={live.layout} onChange={layout => set({ layout })} options={CARD_LAYOUTS.map(value => ({ value, label: CARD_LAYOUT_WORD[value] }))} />
      {canPhoto && <CardPhotos theme={live.theme} layout={live.layout} photos={live.photos} upload={upload} onChange={photos => set({ photos })} />}
    </>}
    {live.theme === "klasik" && <span className={css.groupLabel} aria-hidden>Latar</span>}
    {live.theme === "klasik" && <Segmented<TvDesign> label="Desain" value={live.design} onChange={design => set({ design })} options={(Object.keys(TV_DESIGN_WORD) as TvDesign[]).map(value => ({ value, label: TV_DESIGN_WORD[value] }))} />}
    {canPhoto && live.theme === "klasik" && live.design === "foto" && <div className={css.photoField}>
      <span>Foto latar</span>
      <input ref={picker} className="sr-only" type="file" accept="image/*" aria-label="Pilih foto latar" onChange={pick} />
      <div className={css.photoRow}>
        <button type="button" className={css.photoButton} onClick={() => picker.current?.click()} disabled={photoBusy}><ImagePlus size={18} aria-hidden />{photoBusy ? "Menyimpan…" : live.photo ? "Ganti foto" : "Unggah foto"}</button>
        {live.photo && <button type="button" className={css.photoButton} onClick={() => set({ photo: "" })}><Trash2 size={18} aria-hidden />Hapus</button>}
      </div>
      <small>{photoError || (live.photo ? "Foto dipakai di kedua layar." : "Belum ada foto: layarnya polos gelap. Foto mendatar paling pas, di bawah 5 MB.")}</small>
    </div>}
  </Sheet>;
}
