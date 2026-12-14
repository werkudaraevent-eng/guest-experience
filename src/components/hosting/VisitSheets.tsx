"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ChevronRight, DoorOpen, ImagePlus, Info, MessageCircle, Minus, MoreHorizontal, NotebookPen, Plus, Trash2, UserRound, Users, Utensils } from "lucide-react";
import { Group, RowInfo, Segmented, Sheet } from "@/components/hr/ui";
import fields from "@/components/hr/absen.module.css";
import app from "@/components/hr/app.module.css";
import {
  DEFAULT_PLACE, GUEST_STATES, leadGuest, TEAM_WORD, MAX_GUESTS, stateCounts, TV_DESIGN_WORD, TV_DESIGNS, tvOf, tvTimes, TV_THANKS_CHOICES, sayThanksMin, type TvDesign, type TvSetting, MODE_NOUN, arrivalMessage, gaMessage, gaMissing, gaTarget, isGaGroup, MINISITE_HINT, MINISITE_WORD, PROTOTYPE_TODAY, draftMissing, inviteMessage, parsePeople, sayDay, sayTimes, visitFromDraft, waLink, waNumber, type Draft, type Minisite, type DraftGuest, type FirstVisit, type Guest, type GuestMode, type Visit,
} from "@/lib/hosting/visit";
import { NO_DETAILS, type DetailKey, type Details, type HostingOptions, type Section } from "@/lib/hosting/fields";
import { carriedWords, guestKey, knownHistory, knownLine, mergeCarry, suggestGuests, type KnownGuest } from "@/lib/hosting/directory";
import { copyText } from "@/lib/hosting/download";
import { CardPhotos } from "./CardPhotos";
import { mealChoices, mealKeys, mealLine, NO_MEAL, toggleMeal, type MealOption } from "@/lib/hosting/meals";
import { PlaceChips, VenuePicker, type RoomsLoader } from "./VenuePicker";
import { otherPlaces, roomLine, tickedRooms, venueStatus, type RoomsAnswer } from "@/lib/hosting/rooms";
import { fitPhoto } from "@/lib/hosting/photo-fit";
import { photoAddressesOf } from "@/lib/hosting/photo-store";
import { errorText } from "@/components/pra-wam/api";
import type { PhotoUpload } from "./sync";
import { CARD_LAYOUT_WORD, CARD_LAYOUTS, TV_THEMES, TV_THEME_HINT, TV_THEME_WORD, type CardLayout, type TvTheme } from "@/lib/hosting/card";
import { MinisiteDetailBody, type PreviewEvent } from "./MinisitePicker";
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
/** The most people one guest row may stand for (12 Dec 2026). */
const PEOPLE_MOST = 999;
/** The number after +62, digits only: no 0, 62 or + in front. */
const localNumber = (phone: string) => phone.replace(/\D/g, "").replace(/^62/, "").replace(/^0+/, "");

/** How many come: − and + around a box that also takes a typed number, from 1 to 999 (12 Dec 2026). */
function PeopleCounter({ label, value, onChange }: { label: string; value: string | undefined; onChange(next: string): void }) {
  const id = useId();
  const count = parsePeople(value) ?? 0;
  const step = (by: number) => onChange(String(Math.min(PEOPLE_MOST, Math.max(1, (count || 1) + by))));
  return <div className={css.inlineField}>
    <label htmlFor={id}>{label}<Req /></label>
    <div className={css.counter3}>
      <button type="button" aria-label={`Kurangi ${label.toLowerCase()}`} disabled={count <= 1} onClick={() => step(-1)}><Minus size={18} aria-hidden /></button>
      <input id={id} type="text" inputMode="numeric" pattern="[0-9]*" required value={value ?? ""} maxLength={3}
        onChange={event => onChange(event.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3))}
        onBlur={() => { if (!count) onChange("1"); }} />
      <button type="button" aria-label={`Tambah ${label.toLowerCase()}`} disabled={count >= PEOPLE_MOST} onClick={() => step(1)}><Plus size={18} aria-hidden /></button>
    </div>
  </div>;
}

/** The WhatsApp number after a fixed +62: digits only, kept as "+62 812…". */
function PhoneField({ label, value, onChange, hintId }: { label: string; value: string; onChange(next: string): void; hintId: string }) {
  const bad = wrong(value);
  return <div className={css.fieldWrap}>
    <label className={fields.field}><span>{label}<Req /></span>
      <span className={css.phoneRow}>
        <span className={css.phoneCode} aria-label="Kode negara Indonesia">+62</span>
        <input type="tel" inputMode="numeric" pattern="[0-9]*" value={localNumber(value)} maxLength={13} required placeholder="81234567890"
          onChange={event => { const digits = localNumber(event.target.value).slice(0, 13); onChange(digits ? `+62 ${digits}` : ""); }}
          aria-invalid={bad ? true : undefined} aria-describedby={bad ? hintId : undefined} />
      </span></label>
    {bad && <small id={hintId} className={fields.fieldHint}>Nomor HP dimulai dengan 8, mis. 81234567890.</small>}
  </div>;
}

/**
 * One guest (12 Dec 2026, the owner's corrected flow): a person (name, how many come, job and company,
 * WhatsApp) or a company (its name, how many come, the contact's name and WhatsApp). How many is − and +
 * with a typed number; the number is digits after a fixed +62.
 */
function GuestFields({ mode, value, onChange, hintId, suggestions = [], onSuggest }: { mode: GuestMode; value: DraftGuest; onChange(next: DraftGuest): void; hintId: string; suggestions?: KnownGuest[]; onSuggest?(guest: KnownGuest): void }) {
  const company = mode === "perusahaan";
  return <>
    <label className={fields.field}><span>{company ? "Nama perusahaan" : "Nama tamu"}<Req /></span>
      <input type="text" value={value.name} maxLength={80} required placeholder={company ? "PT Maju Bersama" : "Bapak Andi Wijaya"} onChange={event => onChange({ ...value, name: event.target.value })} /></label>
    {suggestions.length > 0 && <ul className={css.suggest} aria-label={company ? "Perusahaan yang pernah berkunjung" : "Tamu yang pernah berkunjung"}>
      {suggestions.map(known => <li key={known.key}><button type="button" onClick={() => {
        onChange({ ...value, name: known.name, phone: known.phone, position: known.position, ...(company ? { contact: known.contact } : {}), ...(known.people ? { people: String(known.people) } : {}) });
        onSuggest?.(known);
      }}><strong>{known.name}</strong><span>{[knownLine(known), knownHistory(known)].filter(Boolean).join(" · ")}</span><em>Pakai data ini</em></button></li>)}
    </ul>}
    {company && <PeopleCounter label="Jumlah orang" value={value.people} onChange={people => onChange({ ...value, people })} />}
    {company
      ? <label className={fields.field}><span>Nama kontak</span>
        <input type="text" value={value.contact ?? ""} maxLength={80} placeholder="Ibu Rina" onChange={event => onChange({ ...value, contact: event.target.value })} /></label>
      : <label className={fields.field}><span>Jabatan dan perusahaan<Req /></span>
        <input type="text" value={value.position ?? ""} maxLength={120} required placeholder="Direktur, PT Maju Bersama" onChange={event => onChange({ ...value, position: event.target.value })} /></label>}
    <PhoneField label={company ? "Nomor WhatsApp kontak" : "Nomor WhatsApp"} value={value.phone} hintId={hintId} onChange={phone => onChange({ ...value, phone })} />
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

/** The steps of a hosting request (12 Dec 2026, the owner's corrected flow): the guest first, the summary and Submit last; WhatsApp only after it. */
const STEPS = ["Data utama tamu", "Pendamping dan tujuan", "Detail kunjungan", "Preferensi tamu", "Saran ruangan", "Ringkasan kunjungan"] as const;
const OPTIONAL_STEPS = new Set([3, 4]);
/** The special needs a guest may have, ticked in step 4 (kept as one line in the visit's comfort detail). */
const NEEDS = ["Kopi", "Vegetarian", "Layanan khusus"] as const;
const OTHER_ROOM = "__lainnya";
/** The meals to tick (several may be): every option but "no meal", which is simply none ticked. */
const mealOptions = (current: string, meals: readonly MealOption[]) => mealChoices(current, meals).filter(meal => meal.key !== NO_MEAL).map(meal => ({ value: meal.key, label: meal.name }));
/** One line per mini site on its tile; the full hint stays under the tiles. */
const MINISITE_SHORT: Record<Minisite, string> = { panduan: "Cara menuju dan suasana kantor", lengkap: "Acara, konfirmasi hadir, dan panduan", tidak: "Hanya pesan WhatsApp, tanpa link" };

function Stepper({ at, reach, onGo }: { at: number; reach: number; onGo(step: number): void }) {
  const box = useRef<HTMLDivElement>(null);
  // A new step starts at its top: the sheet's own scrolling box goes back up (not the stepper pushed under the bar).
  useEffect(() => {
    let node = box.current?.parentElement ?? null;
    while (node && !(node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY))) node = node.parentElement;
    node?.scrollTo?.({ top: 0 });
  }, [at]);
  return <div ref={box} className={css.stepper} aria-label={`Langkah ${at} dari ${STEPS.length}: ${STEPS[at - 1]}`}>
    <ol className={css.stepDots}>{STEPS.map((name, index) => {
      const number = index + 1;
      const state = number === at ? "now" : number <= reach ? "done" : undefined;
      return <li key={name}><button type="button" data-state={state} disabled={number > reach || number === at} aria-current={number === at ? "step" : undefined}
        aria-label={`Langkah ${number}: ${name}`} onClick={() => onGo(number)}>{number}</button></li>;
    })}</ol>
    <h3 className={css.stepTitle}>{STEPS[at - 1]}{OPTIONAL_STEPS.has(at) && <span className={css.optional}>Opsional</span>}</h3>
  </div>;
}

/** Tiles to pick one (radio) or several (checkbox), two a row, the picked ones bordered in the accent colour. */
function Tiles({ label, name, multiple = false, required = false, single = false, options, picked, onPick }: { label: string; name: string; multiple?: boolean; required?: boolean; single?: boolean; options: { value: string; label: string; sub?: string }[]; picked: readonly string[]; onPick(value: string): void }) {
  return <fieldset className={css.tiles}>
    <legend className={css.tilesLabel}>{label}{required && <Req />}</legend>
    <div className={css.tileGrid} data-single={single || undefined}>{options.map(option => <label key={option.value} className={css.tile} data-on={picked.includes(option.value) || undefined}>
      <input type={multiple ? "checkbox" : "radio"} name={name} value={option.value} checked={picked.includes(option.value)} onChange={() => onPick(option.value)} />
      <span><strong>{option.label}</strong>{option.sub && <small>{option.sub}</small>}</span>
    </label>)}</div>
  </fieldset>;
}

/** Step 5: the rooms HR/GA ticked on the floor plan (with their state at the visit's hours), the places outside it, and "Lainnya". */
function RoomChoice({ visit, options, rooms, value, onChange }: { visit: Pick<Visit, "date" | "time" | "endTime">; options: HostingOptions; rooms: RoomsLoader; value: string; onChange(next: string): void }) {
  const [answer, setAnswer] = useState<RoomsAnswer | null>(null);
  const { date, time, endTime } = visit;
  useEffect(() => {
    if (!options.venueRooms.length) return;
    let alive = true;
    rooms({ date, time, endTime }).then(found => { if (alive) setAnswer(found); }, () => undefined);
    return () => { alive = false; };
  }, [rooms, options.venueRooms, date, time, endTime]);
  const ticked = answer?.ready ? tickedRooms(answer.rooms, options.venueRooms) : [];
  const places = otherPlaces(options.venues, ticked);
  const known = [...ticked.map(room => room.name), ...places];
  const other = value !== "" && !known.includes(value);
  const [typing, setTyping] = useState(other);
  const choices = [
    ...ticked.map(room => { const status = venueStatus(room.id, answer?.uses ?? []); return { value: room.name, label: room.name, sub: status.tone === "busy" ? status.text : roomLine(room) || "Kosong" }; }),
    ...places.map(place => ({ value: place, label: place })),
    { value: OTHER_ROOM, label: "Lainnya" },
  ];
  return <>
    <Tiles label="Ruangan yang disarankan" name="ruang" options={choices} picked={typing || other ? [OTHER_ROOM] : value ? [value] : []}
      onPick={pick => { if (pick === OTHER_ROOM) { setTyping(true); onChange(other ? value : ""); } else { setTyping(false); onChange(value === pick ? "" : pick); } }} />
    {(typing || other) && <label className={fields.field}><span>Ruangan lain</span>
      <input type="text" value={value} maxLength={160} placeholder="Nama ruangan" onChange={event => onChange(event.target.value)} /></label>}
    <p className={css.infoNote}><Info size={16} aria-hidden />Saran saja. Tim kantor menentukan ruangan sesuai prioritas.</p>
  </>;
}

export type NewExtras = Pick<Extras, "purpose" | "meal" | "mealNote" | "companions" | "firstVisit" | "company">;

export function NewVisitSheet({ me, known, created, meals, options, rooms, onCreate, onSent, onClose, onOpen }: {
  me: string; known: KnownGuest[]; created: Visit | null; meals: readonly MealOption[]; options: HostingOptions; rooms: RoomsLoader;
  onCreate(draft: Draft, extras: NewExtras, details: Details): void; onSent(visitId: string, guestId: string): void; onClose(): void; onOpen(id: string): void;
}) {
  const [step, setStep] = useState(1);
  const [event, setEvent] = useState<Event>({ title: "", date: "", time: "10:00", endTime: "", place: DEFAULT_PLACE, pic: me });
  const [mode, setMode] = useState<GuestMode>("orang");
  const [guests, setGuests] = useState<DraftGuest[]>([{ name: "", phone: "", people: "1" }]);
  const [minisite, setMinisite] = useState<Minisite>("panduan");
  // The choice read in full (a screen of its own, the form behind it keeps what was typed).
  const [detail, setDetail] = useState<Minisite | null>(null);
  // Guests picked from earlier visits: what is known about them is carried into this visit (only while they are still in the form).
  const [picked, setPicked] = useState<KnownGuest[]>([]);
  const [extras, setExtras] = useState<NewExtras>({ purpose: "", meal: "tidak", mealNote: "", companions: "", firstVisit: "", company: "" });
  const [relation, setRelation] = useState("");
  const [agenda, setAgenda] = useState("");
  const [drink, setDrink] = useState("");
  const [food, setFood] = useState("");
  const [needs, setNeeds] = useState<string[]>([]);
  const [venue, setVenue] = useState("");
  const [sending, setSending] = useState(false);
  const taken = new Set(guests.filter(guest => guest.phone.trim()).map(guest => guestKey(mode, guest.phone, guest.name)));
  const carry = mergeCarry(picked.filter(known => taken.has(known.key)).map(known => known.carry));
  // A person is one guest; only a company says how many come (12 Dec 2026).
  const draft: Draft = { ...event, mode, minisite, guests: mode === "perusahaan" ? guests : guests.map(guest => ({ ...guest, people: undefined })), carry };
  const missing = draftMissing(draft);
  const setGuest = (index: number, next: DraftGuest) => setGuests(list => list.map((guest, at) => at === index ? next : guest));
  const setExtra = (patch: Partial<NewExtras>) => setExtras(current => ({ ...current, ...patch }));
  // What the later steps hold, as the visit's details; a returning guest's earlier answers fill what is left empty.
  const typed: Partial<Details> = {
    relation: relation.trim(), agenda: agenda.trim(), venue: venue.trim(), comfort: needs.join(", "),
    preferences: [drink.trim() && `Minuman: ${drink.trim()}`, food.trim() && `Makanan: ${food.trim()}`].filter(Boolean).join("; "),
  };
  const details: Details = { ...NO_DETAILS, ...Object.fromEntries(Object.entries(carry?.details ?? {}).filter(([, value]) => value)), ...Object.fromEntries(Object.entries(typed).filter(([, value]) => value)) };
  const sketch = { date: event.date || PROTOTYPE_TODAY, time: event.time || "10:00", endTime: event.endTime };
  const noPosition = mode === "orang" && guests.some(guest => guest.name.trim() && !guest.position?.trim());
  const stepMissing = step === 1 ? [...missing, ...(noPosition ? ["jabatan dan perusahaan"] : [])] : step === 2 ? [...(extras.companions.trim() ? [] : ["pendamping"]), ...(extras.purpose.trim() ? [] : ["tujuan kunjungan"])] : [];
  const [tried, setTried] = useState(false);
  const [reach, setReach] = useState(1);
  const submit = () => {
    if (sending || missing.length) return;
    setSending(true);
    onCreate(draft, { ...extras, company: carry?.company ?? "", firstVisit: carry?.firstVisit ?? "", purpose: extras.purpose.trim(), companions: extras.companions.trim(), mealNote: extras.mealNote.trim() }, details);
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

  const go = (to: number) => { setTried(false); setStep(to); setReach(most => Math.max(most, to)); };
  const next = () => { if (stepMissing.length) { setTried(true); return; } go(step + 1); };
  // A step already reached can be opened from the stepper; going past a step with a required field still empty stops there.
  const jump = (to: number) => {
    if (to <= step) { go(to); return; }
    if (stepMissing.length) { setTried(true); return; }
    const firstGap = missing.length ? 1 : (extras.companions.trim() && extras.purpose.trim()) ? 0 : 2;
    go(firstGap && firstGap < to ? firstGap : to);
  };
  const people = draft.guests.reduce((sum, guest) => sum + (guest.name.trim() ? parsePeople(guest.people) ?? 1 : 0), 0);
  const summary: { at: number; icon: ReactNode; title: string; value: string }[] = [
    { at: 1, icon: <UserRound size={20} aria-hidden />, title: "Data tamu", value: [event.title.trim(), guests.filter(guest => guest.name.trim()).map(guest => guest.name.trim()).join(", "), people ? `${people} tamu` : "", event.date && `${sayDay(event.date)}, ${sayTimes(event.time, event.endTime)}`].filter(Boolean).join(" · ") },
    { at: 2, icon: <Users size={20} aria-hidden />, title: "Pendamping dan tujuan", value: [extras.companions.trim() && `Pendamping: ${extras.companions.trim()}`, extras.purpose.trim() && `Tujuan: ${extras.purpose.trim()}`].filter(Boolean).join(" · ") },
    { at: 3, icon: <NotebookPen size={20} aria-hidden />, title: "Detail dan preferensi", value: [details.relation && `Latar: ${details.relation}`, details.preferences, details.comfort].filter(Boolean).join(" · ") || "Tidak diisi" },
    { at: 2, icon: <Utensils size={20} aria-hidden />, title: "Konsumsi", value: mealLine(extras, meals) || "Tanpa makanan" },
    { at: 5, icon: <DoorOpen size={20} aria-hidden />, title: "Saran ruangan", value: details.venue || "Tidak diisi" },
  ];
  const foot = step === STEPS.length
    ? <button type="button" className={css.wizardNext} disabled={missing.length > 0 || sending} onClick={submit}>{sending ? "Mengirim…" : "Submit request"}</button>
    : <>
      {OPTIONAL_STEPS.has(step) && <button type="button" className={css.wizardBack} onClick={() => go(step + 1)}>Lewati</button>}
      <button type="button" className={css.wizardNext} aria-disabled={stepMissing.length > 0 || undefined} onClick={next}>Lanjut</button>
    </>;

  return <Sheet title="Request hosting" step={`langkah-${step}`} lead={step === 1 ? { kind: "cancel", onClick: onClose } : { kind: "back", onClick: () => go(step - 1) }}>
    <Stepper at={step} reach={reach} onGo={jump} />
    {step === 1 && <>
      <EventFields short value={event} onChange={setEvent} />
      <div className={css.guestsCard}>
        <Segmented<GuestMode> label="Cara mengisi tamu" value={mode} onChange={setMode} options={[{ value: "orang", label: "Per tamu" }, { value: "perusahaan", label: "Per perusahaan" }]} />
        {guests.map((guest, index) => <div key={index} className={css.guestBlock}>
          {guests.length > 1 && <div className={css.guestHead}><span>{MODE_NOUN[mode]} {index + 1}</span>
            <button type="button" className={`${css.textButton} ${css.textDanger}`} onClick={() => setGuests(list => list.filter((_, at) => at !== index))}>Hapus</button></div>}
          <GuestFields mode={mode} value={guest} hintId={`nomor-${index}`} onChange={next => setGuest(index, next)}
            suggestions={suggestGuests(known, guest.name, mode, taken)} onSuggest={pick => setPicked(list => [...list.filter(other => other.key !== pick.key), pick])} />
        </div>)}
        <button type="button" className={css.addGuest} disabled={guests.length >= MAX_GUESTS} onClick={() => setGuests(list => [...list, { name: "", phone: "", people: "1" }])}>
          <Plus size={18} aria-hidden />{guests.length >= MAX_GUESTS ? `Paling banyak ${MAX_GUESTS}` : `Tambah ${MODE_NOUN[mode].toLowerCase()}`}
        </button>
      </div>
      <Tiles label="Pilihan microsite" name="microsite" required single picked={[minisite]} onPick={pick => setMinisite(pick as Minisite)}
        options={(["panduan", "lengkap", "tidak"] as Minisite[]).map(kind => ({ value: kind, label: MINISITE_WORD[kind], sub: MINISITE_SHORT[kind] }))} />
      <p className={css.small}>{MINISITE_HINT[minisite]} <button type="button" className={css.textButton} onClick={() => setDetail(minisite)}>Lihat contoh</button></p>
      {carry && carriedWords(carry).length > 0 && <p className={css.carried} role="status">Dari kunjungan sebelumnya sudah terisi: {carriedWords(carry).join(", ")}.</p>}
    </>}
    {step === 2 && <>
      <label className={fields.field}><span>Pendamping tamu<Req /></span>
        <input type="text" value={extras.companions} maxLength={160} required placeholder="Nama pendamping" onChange={change => setExtra({ companions: change.target.value })} /></label>
      <label className={fields.field}><span>Tujuan kunjungan<Req /></span>
        <input type="text" value={extras.purpose} maxLength={400} required placeholder="Diskusi kerja sama" onChange={change => setExtra({ purpose: change.target.value })} /></label>
      <Tiles label="Kebutuhan konsumsi" name="konsumsi" multiple options={mealOptions(extras.meal, meals)} picked={mealKeys(extras.meal)} onPick={key => setExtra({ meal: toggleMeal(extras.meal, key) })} />
      <label className={fields.field}><span>Catatan konsumsi</span>
        <input type="text" value={extras.mealNote} maxLength={160} placeholder="Tidak pedas, 1 vegetarian" onChange={change => setExtra({ mealNote: change.target.value })} /></label>
    </>}
    {step === 3 && <>
      <Tiles label="Latar belakang" name="latar" options={options.relations.map(item => ({ value: item, label: item }))} picked={[relation || details.relation]} onPick={pick => setRelation(current => current === pick ? "" : pick)} />
      <label className={css.textarea}><span>Ringkasan kegiatan</span>
        <textarea value={agenda} maxLength={300} placeholder="Jelaskan singkat kegiatan kunjungan" onChange={change => setAgenda(change.target.value)} />
        <small className={css.counter}>{agenda.length}/300</small></label>
    </>}
    {step === 4 && <>
      <label className={fields.field}><span>Minuman favorit</span>
        <input type="text" value={drink} maxLength={120} placeholder="Kopi hitam, teh, atau lainnya" onChange={change => setDrink(change.target.value)} /></label>
      <label className={fields.field}><span>Preferensi makanan</span>
        <input type="text" value={food} maxLength={160} placeholder="Tidak pedas, rendah gula" onChange={change => setFood(change.target.value)} /></label>
      <Tiles label="Kebutuhan khusus" name="khusus" multiple options={NEEDS.map(need => ({ value: need, label: need }))} picked={needs} onPick={need => setNeeds(list => list.includes(need) ? list.filter(item => item !== need) : [...list, need])} />
    </>}
    {step === 5 && <RoomChoice visit={sketch} options={options} rooms={rooms} value={venue} onChange={setVenue} />}
    {step === 6 && <ul className={css.summaryList}>{summary.map(row => <li key={row.title}>
      <button type="button" className={css.summaryRow} onClick={() => go(row.at)} aria-label={`Ubah ${row.title.toLowerCase()}`}>
        <span className={css.summaryIcon}>{row.icon}</span>
        <span className={css.summaryText}><strong>{row.title}</strong><small>{row.value || "Belum diisi"}</small></span>
        <ChevronRight size={18} aria-hidden />
      </button></li>)}</ul>}
    {stepMissing.length > 0 && <p className={tried ? css.warn : css.small} role={tried ? "alert" : "status"}>Masih perlu: {stepMissing.join(", ")}.</p>}
    <div className={css.wizardFoot}>{foot}</div>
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
  const [guest, setGuest] = useState<DraftGuest>({ name: "", phone: "", people: "1" });
  const ready = guest.name.trim() !== "" && waNumber(guest.phone) !== null && (mode === "perusahaan" ? parsePeople(guest.people) !== undefined : !!guest.position?.trim());
  return <Sheet title={`Tambah ${MODE_NOUN[mode].toLowerCase()}`} lead={{ kind: "cancel", onClick: onClose }} action={<Bar disabled={!ready} onClick={() => onSave(mode === "perusahaan" ? guest : { ...guest, people: undefined })}>Tambah</Bar>}>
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
    <Tiles label="Pertama kali ke kantor Werkudara?" name="pertama" picked={[value || "belum"]} onPick={pick => onChange(pick === "belum" ? "" : pick as FirstVisit)}
      options={[{ value: "ya", label: "Ya" }, { value: "tidak", label: "Pernah datang" }, { value: "belum", label: "Belum tahu" }]} />
    <small className={css.small}>Tamu yang baru pertama datang disambut dan diajak keliling kantor oleh tim GA.</small>
  </div>;
}
function MealFields({ value, onChange, current, meals }: { value: Pick<Extras, "meal" | "mealNote">; onChange(patch: Partial<Extras>): void; current: string; meals: readonly MealOption[] }) {
  return <>
    <Tiles label="Konsumsi" name="makanan" multiple picked={mealKeys(value.meal)} onPick={key => onChange({ meal: toggleMeal(value.meal, key) })}
      options={mealOptions(current, meals)} />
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
  // The name and the company are shown filled too (12 Dec 2026), as the screen above shows them; kept only when changed.
  const typed = (value: string | undefined, fallback: string) => value !== undefined && value.trim() !== fallback ? value.trim() : undefined;
  // The thank-you card's name and company are its own (14 Dec 2026), filled with the welcome's and kept only when changed from them.
  const welcomeSide = tvOf({ ...visit, tv: { ...own, thanksName: undefined, thanksNote: undefined } });
  // The automatic name follows the lead picked here, so a name not typed by hand changes with it.
  const autoNow = tvOf({ ...visit, tv: { lead: own.lead } });
  const clean = (): Partial<TvSetting> => ({ design: own.design, lead: own.lead && own.lead !== visit.guests[0]?.id ? own.lead : undefined, name: typed(own.name, autoNow.name) || undefined, note: typed(own.note, auto.note) || undefined, thanksName: typed(own.thanksName, welcomeSide.name) || undefined, thanksNote: typed(own.thanksNote, welcomeSide.note) || undefined, thanks: thanksTyped || undefined, photo: own.photo || undefined, thanksOn: own.thanksOn, thanksMin: own.thanksMin, theme: own.theme, layout: own.layout, photos: own.photos?.length ? own.photos : undefined });
  // The Werkudara card is drawn: always for the welcome, and for the thanks when it is Klasik.
  const classic = screen === "sambutan" || live.theme === "klasik";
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
    {visit.mode === "orang" && visit.guests.length >= 3 && <Tiles label="Ketua rombongan" name="ketua" single
      options={visit.guests.map(guest => ({ value: guest.id, label: guest.name, sub: guest.position || undefined }))} picked={[live.lead]}
      onPick={lead => setOwn(current => ({ ...current, lead, name: undefined, thanksName: undefined }))} />}
    {visit.mode === "orang" && visit.guests.length >= 3 && <p className={css.small}>Tamu tiga orang atau lebih tampil sebagai nama ketua {TEAM_WORD}, mis. {leadGuest({ ...visit, tv: { lead: live.lead } })?.name} {TEAM_WORD}.</p>}
    {screen === "sambutan" ? <>
      <label className={`${css.textarea} ${css.textareaShort}`}><span>Nama di layar</span>
        <textarea rows={2} value={own.name ?? live.name} maxLength={80} placeholder={auto.name} onChange={event => set({ name: event.target.value })}
          onBlur={() => { if (!own.name?.trim()) set({ name: undefined }); }} /></label>
      <label className={`${css.textarea} ${css.textareaShort}`}><span>Perusahaan (di bawah nama)</span>
        <textarea rows={2} value={own.note ?? live.note} maxLength={80} placeholder={auto.note || "Nama perusahaan"} onChange={event => set({ note: event.target.value })}
          onBlur={() => { if (!own.note?.trim()) set({ note: undefined }); }} /></label>
    </> : <>
      <label className={`${css.textarea} ${css.textareaShort}`}><span>Nama di kartu terima kasih</span>
        <textarea rows={2} value={own.thanksName ?? live.thanksName} maxLength={80} placeholder={live.name} onChange={event => set({ thanksName: event.target.value })}
          onBlur={() => { if (!own.thanksName?.trim()) set({ thanksName: undefined }); }} /></label>
      {live.theme !== "klasik" && <label className={`${css.textarea} ${css.textareaShort}`}><span>Perusahaan (di bawah nama)</span>
        <textarea rows={2} value={own.thanksNote ?? live.thanksNote} maxLength={80} placeholder={live.note || "Nama perusahaan"} onChange={event => set({ thanksNote: event.target.value })}
          onBlur={() => { if (!own.thanksNote?.trim()) set({ thanksNote: undefined }); }} /></label>}
      <p className={css.small}>Terisi dari sambutan. Ubah di sini hanya untuk kartu terima kasih; sambutan tidak ikut berubah.</p>
    </>}
    <p className={css.small}>Tekan Enter untuk memindah kata ke baris berikutnya di layar.</p>
    {screen === "terima-kasih" && <label className={css.textarea}><span>Ucapan terima kasih</span>
      <textarea value={own.thanks ?? auto.thanks} maxLength={240} onChange={event => set({ thanks: event.target.value })}
        onBlur={() => { if (!own.thanks?.trim()) set({ thanks: undefined }); }} /></label>}
    {screen === "terima-kasih" && <>
      <span className={css.groupLabel} aria-hidden>Gaya kartu</span>
      <Segmented<TvTheme> label="Kartu" value={live.theme} onChange={theme => set({ theme })} options={TV_THEMES.map(value => ({ value, label: TV_THEME_WORD[value] }))} />
      <p className={css.small}>{TV_THEME_HINT[live.theme]}. Khusus kartu terima kasih; sambutan selalu kartu Werkudara.</p>
    </>}
    {screen === "terima-kasih" && live.theme !== "klasik" && <>
      <span className={css.groupLabel} aria-hidden>Tata letak</span>
      <Segmented<CardLayout> label="Tata letak" value={live.layout} onChange={layout => set({ layout })} options={CARD_LAYOUTS.map(value => ({ value, label: CARD_LAYOUT_WORD[value] }))} />
      {canPhoto && <CardPhotos theme={live.theme} layout={live.layout} photos={live.photos} upload={upload} onChange={photos => set({ photos })} />}
    </>}
    {classic && <span className={css.groupLabel} aria-hidden>Latar</span>}
    {classic && <Segmented<TvDesign> label="Desain" value={live.design} onChange={design => set({ design })} options={TV_DESIGNS.map(value => ({ value, label: TV_DESIGN_WORD[value] }))} />}
    {canPhoto && classic && live.design === "foto" && <div className={css.photoField}>
      <span>Foto latar</span>
      <input ref={picker} className="sr-only" type="file" accept="image/*" aria-label="Pilih foto latar" onChange={pick} />
      <div className={css.photoRow}>
        <button type="button" className={css.photoButton} onClick={() => picker.current?.click()} disabled={photoBusy}><ImagePlus size={18} aria-hidden />{photoBusy ? "Menyimpan…" : live.photo ? "Ganti foto" : "Unggah foto"}</button>
        {live.photo && <button type="button" className={css.photoButton} onClick={() => set({ photo: "" })}><Trash2 size={18} aria-hidden />Hapus</button>}
      </div>
      <small>{photoError || (live.photo ? "Foto dipakai di kedua layar." : "Belum ada foto: latarnya gelap. Unggah foto apa saja; yang mendatar paling pas, di bawah 5 MB.")}</small>
    </div>}
  </Sheet>;
}
