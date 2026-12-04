import { z } from "zod";
import { parseContactPhone } from "./contact-phone";

/**
 * The hosting brief: what the person who invited the guests tells hospitality before the visit.
 * Server only (service role), never in the event document the guest page reads. Food and access
 * needs per guest come from the confirmations; the brief names who comes and what to prepare.
 *
 * Since 3 Dec 2026 (hosting review) the brief holds every guest, not one: a visit is usually 4 or 5
 * people, each with a name, how to address them and a position, which GA needs on the printed sheet.
 * A brief saved in the old shape (one guest_name) is read as a list of one.
 */
export const briefRelations = ["client", "prospect", "partner", "vendor", "other"] as const;
export type BriefRelation = (typeof briefRelations)[number];
export const briefRelationLabels: Record<BriefRelation, string> = { client: "Klien", prospect: "Calon klien", partner: "Mitra", vendor: "Vendor", other: "Lainnya" };

/** In the order of the day; committee meetings often run into the evening. */
export const briefMeals = ["breakfast", "snack", "lunch", "early_dinner", "dinner", "coffee"] as const;
export type BriefMeal = (typeof briefMeals)[number];
export const briefMealLabels: Record<BriefMeal, string> = {
  breakfast: "Sarapan", snack: "Minuman & snack", lunch: "Makan siang", early_dinner: "Early dinner", dinner: "Makan malam", coffee: "Kopi/teh saja",
};

/**
 * Where the guests eat: places picked from the office plan and the WAM rooms (Pantry, Communal
 * Space, Vasuki, Nagapadma, CFC Ananta Room, Antareja…), or written in, such as a restaurant.
 * Kept as their names, so a renamed room never breaks an old brief.
 */
export const MAX_MEAL_PLACES = 6;
/** The first version (3 Dec 2026) kept a fixed key; read as the place's name. */
const oldPlaceLabels: Record<string, string> = { meeting_room: "Ruang meeting", pantry: "Pantry", communal: "Communal Space", outside: "Restoran di luar" };

export const MAX_BRIEF_GUESTS = 10;

const text = (max: number) => z.string().trim().max(max).default("");
/** A WhatsApp number as typed; kept only when it reads as an Indonesian mobile number (628…). */
const phone = z.string().trim().max(30).default("").transform(value => value ? parseContactPhone(value)?.international ?? "" : "");

export const briefGuestSchema = z.object({
  name: text(150), preferred: text(100), position: text(250), phone,
});
export type BriefGuest = z.infer<typeof briefGuestSchema>;
export const emptyGuest = (): BriefGuest => ({ name: "", preferred: "", position: "", phone: "" });

const shape = z.object({
  host_name: text(150), host_role: text(150),
  guests: z.array(briefGuestSchema).min(1).max(MAX_BRIEF_GUESTS).default([emptyGuest()]),
  relation: z.union([z.enum(briefRelations), z.literal("")]).default(""), relation_other: text(150),
  first_visit: z.boolean().nullable().default(null),
  history: text(1000), purpose: text(1000), outcome: text(1000),
  meals: z.array(z.enum(briefMeals)).max(briefMeals.length).default([]), meal_notes: text(500),
  meal_places: z.array(z.string().trim().min(1).max(150)).max(MAX_MEAL_PLACES).default([]),
  food_likes: text(500),
  interests: text(1000), comfort: text(1000),
});

/** A brief from before 3 Dec 2026 had one guest in guest_name, guest_preferred and guest_position. */
function upgrade(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  let brief = value as Record<string, unknown>;
  if (!Array.isArray(brief.guests)) {
    const { guest_name, guest_preferred, guest_position, ...rest } = brief;
    brief = { ...rest, guests: [{ name: guest_name ?? "", preferred: guest_preferred ?? "", position: guest_position ?? "", phone: "" }] };
  }
  if (!Array.isArray(brief.meal_places) && ("meal_place" in brief || "meal_place_other" in brief)) {
    const { meal_place, meal_place_other, ...rest } = brief;
    const typed = typeof meal_place_other === "string" ? meal_place_other.trim() : "";
    const place = meal_place === "other" ? typed : meal_place === "outside" ? typed || oldPlaceLabels.outside : oldPlaceLabels[String(meal_place)] ?? "";
    brief = { ...rest, meal_places: place ? [place] : [] };
  }
  return brief;
}

export const hostingBriefSchema = z.preprocess(upgrade, shape);
export type HostingBrief = z.infer<typeof shape>;
export const emptyBrief = (): HostingBrief => shape.parse({});
/** The brief with its version for the save check; `migrated` is false before its table exists. */
export type BriefState = { brief: HostingBrief; version: number; migrated: boolean };

/** A brief read from the database, whatever shape it was saved in. */
export function readBrief(value: unknown): HostingBrief {
  const parsed = hostingBriefSchema.safeParse(value ?? {});
  if (parsed.success) return parsed.data;
  // Unknown meal keys from a later version must not wipe the whole brief.
  const loose = upgrade(value);
  if (loose && typeof loose === "object") {
    const record = loose as Record<string, unknown>;
    const meals = Array.isArray(record.meals) ? record.meals.filter((meal): meal is BriefMeal => (briefMeals as readonly unknown[]).includes(meal)) : [];
    const places = Array.isArray(record.meal_places) ? record.meal_places.filter((place): place is string => typeof place === "string" && !!place.trim()).slice(0, MAX_MEAL_PLACES) : [];
    const retry = hostingBriefSchema.safeParse({ ...record, meals, meal_places: places });
    if (retry.success) return retry.data;
  }
  return emptyBrief();
}

/** Guests with at least a name. */
export const namedGuests = (brief: HostingBrief) => brief.guests.filter(guest => guest.name.trim());

/** Resize the list to `count` guests, keeping what was typed for those that stay. */
export function withGuestCount(brief: HostingBrief, count: number): HostingBrief {
  const size = Math.min(MAX_BRIEF_GUESTS, Math.max(1, Math.round(count)));
  const guests = brief.guests.slice(0, size);
  while (guests.length < size) guests.push(emptyGuest());
  return { ...brief, guests };
}

export const briefFilled = (brief: HostingBrief) =>
  Object.entries(brief).some(([key, value]) => key === "guests" ? namedGuests(brief).length > 0
    : Array.isArray(value) ? value.length > 0 : typeof value === "string" ? value.trim() !== "" : value !== null);

/** "Budi Hartono (panggil “Pak Budi”)". */
export function guestLabel(guest: BriefGuest) {
  const name = guest.name.trim(), preferred = guest.preferred.trim();
  if (!name) return preferred;
  return preferred && preferred !== name ? `${name} (panggil “${preferred}”)` : name;
}

/** The places written out, in the order picked. */
export const mealPlace = (brief: HostingBrief) => brief.meal_places.join(", ");

export type BriefGroup = { title: string; rows: [string, string][] };

/** The brief as printed: three groups, empty answers shown as a dash so the sheet keeps its shape. */
export function briefGroups(brief: HostingBrief, party: string): BriefGroup[] {
  const or = (value: string) => value.trim() || "—";
  const named = namedGuests(brief);
  const guestRows: [string, string][] = named.length === 0 ? [["Tamu", "—"]]
    : named.map((guest, index) => [named.length === 1 ? "Tamu" : `Tamu ${index + 1}`, [guestLabel(guest), guest.position.trim()].filter(Boolean).join(" · ")]);
  const relation = brief.relation === "other" ? brief.relation_other.trim() || briefRelationLabels.other : brief.relation ? briefRelationLabels[brief.relation] : "";
  const visit = brief.first_visit === null ? "" : brief.first_visit ? "kunjungan pertama" : "pernah berkunjung";
  const meals = [brief.meals.map(meal => briefMealLabels[meal]).join(", "), brief.meal_notes.trim()].filter(Boolean).join(" · ");
  return [
    { title: "Tamu", rows: [...guestRows, ["Rombongan", party], ["Diundang oleh", or([brief.host_name, brief.host_role].map(part => part.trim()).filter(Boolean).join(" · "))]] },
    { title: "Hubungan & tujuan", rows: [["Hubungan", or([relation, visit].filter(Boolean).join(" · "))], ["Riwayat kerja sama", or(brief.history)], ["Tujuan & agenda", or(brief.purpose)], ["Hasil yang diharapkan", or(brief.outcome)]] },
    { title: "Untuk hospitality", rows: [["Konsumsi", or(meals)], ["Lokasi makan", or(mealPlace(brief))], ["Makanan kesukaan", or(brief.food_likes)], ["Minat & topik obrolan", or(brief.interests)], ["Kebutuhan kenyamanan", or(brief.comfort)]] },
  ];
}

/** "Pak Budi" for the invitation's greeting, else the full name. */
export const invitationName = (guest: BriefGuest) => guest.preferred.trim() || guest.name.trim();
