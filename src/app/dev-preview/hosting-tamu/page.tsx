import { EventExperience } from "@/components/guest/EventExperience";
import { guestPageProps } from "@/lib/hosting/event";
import type { Invitation } from "@/lib/hosting/invitation";

/**
 * A guest's own invitation (/k/<token>) with made-up data (8 Dec 2026): the same visit page as an
 * event's (Welcome), made from the visit. The answers are not sent here: look, do not answer.
 * ?bentuk=perusahaan | menjawab | tidak
 */
export const metadata = { title: "Hosting: halaman tamu", robots: { index: false } };
const base: Invitation = { token: "andi1012-k7q2mx", guestId: "g1", guest: "Bapak Andi Contoh", mode: "orang", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", endTime: "11:30", place: "Limasan, Kantor Werkudara", host: "Dita Contoh", company: "PT Maju Bersama", minisite: "lengkap", answer: null };

export default async function Page({ searchParams }: { searchParams: Promise<{ bentuk?: string }> }) {
  const shape = (await searchParams).bentuk;
  const invitation: Invitation = shape === "perusahaan" ? { ...base, mode: "perusahaan", guest: "PT Maju Bersama", people: 6 }
    : shape === "menjawab" ? { ...base, answer: { attendance: "yes", organization: "PT Maju Bersama", partySize: 2, companions: ["Ibu Sari"], dietary: ["vegetarian"], allergy: "", other: "", access: [], accessOther: "", at: "2026-12-08T03:00:00Z" } } : shape === "tidak" ? { ...base, answer: { attendance: "no", organization: "PT Maju Bersama", partySize: 1, companions: [], dietary: [], allergy: "", other: "", access: [], accessOther: "", at: "2026-12-08T03:00:00Z" } } : base;
  return <EventExperience preview previewNotice={false} {...guestPageProps(invitation)} phase="before" rsvpNeeds />;
}
