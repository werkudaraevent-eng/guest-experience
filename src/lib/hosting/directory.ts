/*
 * Hosting (8 Dec 2026): who has visited before. Every visit's guests are folded into one list of
 * people and companies, found again by their WhatsApp number (or the name when there is none),
 * so a new visit can start from what is already known: the number, the position, the company,
 * how they like to be received, and that this is not their first visit.
 */
import { sayDay, waNumber, type Carry, type GuestMode, type Visit } from "./visit";
import { NO_DETAILS, type DetailKey } from "./fields";

/** What is about the guest and stays true from one visit to the next. The rest (agenda, outcome, room) belongs to one visit. */
const PROFILE: DetailKey[] = ["relation", "preferences", "personal", "interests", "relationHistory", "comfort"];

export type KnownGuest = {
  key: string; mode: GuestMode; name: string; phone: string; position: string; company: string; contact: string; people?: number;
  /** Visits already made (a day before today), and when and what the last one was. */
  visited: number; lastDate: string; lastTitle: string;
  carry: Carry;
};

const clean = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
/** One person or company, whatever way the number was written. */
export const guestKey = (mode: GuestMode, phone: string, name: string) => `${mode}:${waNumber(phone) ?? clean(name)}`;

export function knownGuests(visits: Visit[], today: string): KnownGuest[] {
  const byKey = new Map<string, KnownGuest>();
  const ordered = [...visits].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  for (const visit of ordered) {
    const past = visit.date < today;
    for (const guest of visit.guests) {
      const key = guestKey(visit.mode, guest.phone, guest.name);
      const known = byKey.get(key) ?? { key, mode: visit.mode, name: "", phone: "", position: "", company: "", contact: "", visited: 0, lastDate: "", lastTitle: "", carry: { company: "", firstVisit: "", details: {} } };
      // Later visits win, but never with an empty answer.
      known.name = guest.name; known.phone = guest.phone;
      known.position = guest.position || known.position;
      known.contact = guest.contact || known.contact;
      known.people = guest.people ?? known.people;
      known.company = visit.mode === "perusahaan" ? guest.name : visit.company || known.company;
      if (past) { known.visited++; known.lastDate = visit.date; known.lastTitle = visit.title; }
      for (const field of PROFILE) if (visit.details[field].trim()) known.carry.details[field] = visit.details[field];
      byKey.set(key, known);
    }
  }
  return [...byKey.values()].map(known => ({
    ...known,
    carry: {
      company: known.mode === "perusahaan" ? "" : known.company,
      firstVisit: known.visited > 0 ? "tidak" as const : "" as const,
      details: { ...known.carry.details, ...(known.visited > 0 ? { history: `Pernah berkunjung ${known.visited} kali, terakhir ${sayDay(known.lastDate)} (${known.lastTitle})` } : {}) },
    },
  })).sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name));
}

/** Known guests that look like what is being typed (two letters are enough), the ones already in the form left out. */
export function suggestGuests(known: KnownGuest[], query: string, mode: GuestMode, taken: ReadonlySet<string> = new Set()): KnownGuest[] {
  const q = clean(query);
  if (q.length < 2) return [];
  return known.filter(guest => guest.mode === mode && !taken.has(guest.key) && (clean(guest.name).includes(q) || clean(guest.company).includes(q))).slice(0, 4);
}

/** "Direktur · PT Maju Bersama" for the line under a name. */
export const knownLine = (guest: KnownGuest) => [guest.position, guest.mode === "orang" ? guest.company : ""].filter(Boolean).join(" · ");
/** "2 kali berkunjung, terakhir Sel, 2 Des" / "Belum pernah berkunjung". */
export const knownHistory = (guest: KnownGuest) => guest.visited > 0 ? `${guest.visited} kali berkunjung, terakhir ${sayDay(guest.lastDate)}` : "Belum pernah berkunjung";

/** What carrying a known guest's data into a new visit fills in, in words ("perusahaan, hubungan, selera"). */
export function carriedWords(carry: Carry): string[] {
  const words: string[] = [];
  if (carry.company) words.push("perusahaan");
  if (carry.details.relation) words.push("hubungan");
  if (carry.firstVisit === "tidak") words.push("kunjungan pertama");
  if (carry.details.preferences || carry.details.personal) words.push("selera");
  if (carry.details.comfort) words.push("kenyamanan");
  if (carry.details.interests) words.push("minat");
  if (carry.details.history) words.push("riwayat");
  return words;
}

/** Carries from several guests of one visit joined: the first answer found for each field wins. */
export function mergeCarry(carries: Carry[]): Carry | undefined {
  if (carries.length === 0) return undefined;
  const merged: Carry = { company: "", firstVisit: carries.every(carry => carry.firstVisit === "tidak") ? "tidak" : "", details: {} };
  for (const carry of carries) {
    merged.company ||= carry.company;
    for (const key of Object.keys(NO_DETAILS) as DetailKey[]) if (!merged.details[key] && carry.details[key]) merged.details[key] = carry.details[key];
  }
  return merged;
}
