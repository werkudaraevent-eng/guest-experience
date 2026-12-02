/*
 * Kirim pengumuman, "Penerima" (KONTRAK §9 #45): the people an announcement can reach, who among
 * them has a phone that gets Web Push, and what a send reached. Pure: the screen and the tests share
 * it, the server only fills it in.
 */

/** One person Main WAM is on for, as the announce form lists them. */
export type Recipient = {
  id: string;
  name: string;
  department: string;
  bod: boolean;
  panitia: boolean;
  /** The WAM profile photo when there is one; the initials show without it. */
  photo: string | null;
  /** At least one phone or browser with notifications on (pw_push_subscriptions); false = only the bell. */
  phone: boolean;
};

/** What a send reached, counted when it went out (nothing is stored: no column for it). */
export type DeliveryResult = {
  /** Phones that took the notification. */
  sent: number;
  /** Phones that did not take it (the push service refused or did not answer), `removed` included. */
  failed: number;
  /** Of those, the phones the push service no longer knows (404/410): taken off the list. */
  removed: number;
  /** People who got it in the bell. */
  people: number;
  /** Of them: people with no phone on, so the bell only; their ids, so panitia can tell them another way. */
  withoutPhone: string[];
  /** False while the server has no VAPID keys: nothing could go to a phone. */
  ready: boolean;
  /** Chosen people left out because Main WAM is no longer on for them. */
  dropped: number;
};

/** "Menjangkau N orang · M dengan notifikasi HP aktif · K hanya di lonceng". */
export type Reach = { total: number; withPhone: number; bellOnly: number };

export const reachOf = (people: readonly Recipient[]): Reach => {
  const withPhone = people.filter(person => person.phone).length;
  return { total: people.length, withPhone, bellOnly: people.length - withPhone };
};

/** Who an audience choice means among everyone (the same rules the server applies in resolveAudience). */
export type AudienceChoice =
  | { type: "semua" }
  | { type: "panitia" }
  | { type: "departemen"; departments: ReadonlySet<string> | readonly string[] }
  | { type: "orang"; ids: ReadonlySet<string> | readonly string[] };

const has = (set: ReadonlySet<string> | readonly string[], value: string) => (Array.isArray(set) ? set.includes(value) : (set as ReadonlySet<string>).has(value));

export function audiencePeople(people: readonly Recipient[], choice: AudienceChoice): Recipient[] {
  switch (choice.type) {
    case "semua": return [...people];
    case "panitia": return people.filter(person => person.panitia);
    case "departemen": return people.filter(person => has(choice.departments, person.department));
    case "orang": return people.filter(person => has(choice.ids, person.id));
  }
}

/** BOD first, then by name: the one order of every list of people on this screen. */
export function sortPeople<T extends Pick<Recipient, "name" | "bod">>(people: readonly T[]): T[] {
  return [...people].sort((a, b) => Number(b.bod) - Number(a.bod) || a.name.localeCompare(b.name, "id"));
}

/** The people matching what was typed (name or department), in order. */
export function searchPeople<T extends Pick<Recipient, "name" | "bod" | "department">>(people: readonly T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  return sortPeople(people.filter(person => !needle || person.name.toLowerCase().includes(needle) || person.department.toLowerCase().includes(needle)));
}

/** Everyone of a department, for "Pilih semua di departemen X". */
export const departmentIds = (people: readonly Recipient[], department: string): string[] => people.filter(person => person.department === department).map(person => person.id);

/** The departments with how many people each has (name order), for the quick action. */
export function departmentList(people: readonly Recipient[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const person of people) { const name = person.department.trim(); if (name) counts.set(name, (counts.get(name) ?? 0) + 1); }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "id"));
}

/** The words of the audience in the sent list ("12 orang pilihan"), written to pw_announcements.audience_label. */
export const chosenLabel = (n: number): string => `${n} orang pilihan`;

