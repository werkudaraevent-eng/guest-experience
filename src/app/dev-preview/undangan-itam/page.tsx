import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import type { InvitationData } from "@/lib/pra-wam/invitation";
import type { SeatOccupant, SeatingData } from "@/lib/pra-wam/invitation-seating";
import { Preview } from "./Preview";

export const dynamic = "force-dynamic";

const SAMPLE_NAMES = ["Pak Bagus", "Pak Fadli", "Chief of Staff", "Ayu Lestari", "Budi Santoso", "Citra Dewi", "Dimas Pratama", "Eka Wulandari", "Fajar Nugroho", "Gita Maharani", "Hendra Wijaya", "Indah Permata", "Joko Susilo", "Kartika Sari", "Lukman Hakim", "Maya Anggraini", "Nanda Kirana", "Oka Mahendra", "Putri Ayuningtyas", "Rizky Ramadhan", "Sinta Dewanti", "Teguh Santoso", "Umi Kalsum", "Vina Oktaviani", "Wahyu Hidayat", "Yoga Pranata", "Zahra Amalia", "Aldo Firmansyah", "Bella Safitri", "Candra Kusuma", "Dewi Lestari", "Erlangga Putra"];

/**
 * Undangan ITAMxBOD 2026 (14 Des 2026) with made-up data, inside the app's frame. ?jawab=hadir|izin opens it
 * already answered, ?tema=terang the light theme, ?panjang=1 a very long name and department, ?tanpa-tokoh=1 the
 * generic silhouette (a person with no tokoh card yet). After "Hadir" the seating plan opens with made-up seats:
 * ?jumlah=22 sets how many sit (incl. 3 hosts), ?kursi=9 which chair is the viewer's (kursi=0: none left for them).
 */
export default async function DevItamInvitationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { jawab, tema, panjang, "tanpa-tokoh": tanpa, jumlah, kursi } = await searchParams;
  const long = panjang === "1";
  const data: InvitationData = {
    sessionId: "00000000-0000-4000-8000-000000000001",
    person: long ? "Brigitha Paramitha Maharesmi Nugraheni Putri" : "I Dewa Agung Kayana Abhipraya Putra Bandjar",
    department: long ? "Business & Administrative Services" : "Sales & Marketing",
    dayNo: 1, sessionNo: 1,
    startsAt: "2026-12-16T02:30:00.000Z", endsAt: "2026-12-16T04:30:00.000Z",
    place: "Vasuki",
    silhouette: tanpa === "1" ? null : "/figur/salvador-dali.webp",
    response: jawab === "hadir" || jawab === "izin" ? jawab : null,
  };
  const total = Math.max(1, Math.min(40, Number(jumlah) || 22));
  const chair = kursi === undefined ? 9 : Number(kursi);
  const hostCount = Math.min(3, total);
  const seats: SeatOccupant[] = Array.from({ length: Math.min(total, 32) }, (_, at) => ({
    name: SAMPLE_NAMES[at % SAMPLE_NAMES.length], department: at < hostCount ? "Executive Office" : "Sales & Marketing", host: at < hostCount,
    // every third person has not filled the questionnaire: no starters
    starters: at % 3 === 0 ? [] : [
      { label: "Suka dilakukan di luar kerja", lines: at % 2 ? ["Mendaki gunung", "Fotografi"] : ["Memasak", "Bersepeda"] },
      { label: "Hal yang jarang diketahui orang kantor", lines: [at % 2 ? "Pernah jadi penyiar radio kampus." : "Bisa bermain biola sejak SD."] },
    ],
  }));
  const seating: SeatingData = { sessionId: data.sessionId, total, hostCount, mine: chair >= 1 && chair <= total && chair <= 32 ? chair - 1 : null, seats };
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-peserta", name: data.person, nickname: "Dewa", department: data.department, roles: [], photo: null }} unread={0} waiting={0} phaseLabel="Pra WAM">
      <Preview data={data} seating={seating} />
    </WamFrame>
  </div>;
}
