import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import type { InvitationData } from "@/lib/pra-wam/invitation";
import type { SeatOccupant, SeatRole, SeatingData } from "@/lib/pra-wam/invitation-seating";
import { Preview } from "./Preview";

export const dynamic = "force-dynamic";

const SAMPLE_MBTI = ["ENTJ", "INFJ", "ISTP", "ISFJ", "ENFP", "ESFP", "INFP", "ISTJ", "ESTP", "ISFP", "ESFJ", "ENTP", "INTJ", "ENFJ", "INTP", "ESTJ"];
const SAMPLE_NAMES = ["Pak Bagus", "Pak Fadli", "Chief of Staff", "Ayu Lestari", "Budi Santoso", "Citra Dewi", "Dimas Pratama", "Eka Wulandari", "Fajar Nugroho", "Gita Maharani", "Hendra Wijaya", "Indah Permata", "Joko Susilo", "Kartika Sari", "Lukman Hakim", "Maya Anggraini", "Nanda Kirana", "Oka Mahendra", "Putri Ayuningtyas", "Rizky Ramadhan", "Sinta Dewanti", "Teguh Santoso", "Umi Kalsum", "Vina Oktaviani", "Wahyu Hidayat", "Yoga Pranata", "Zahra Amalia", "Aldo Firmansyah", "Bella Safitri", "Candra Kusuma", "Dewi Lestari", "Erlangga Putra"];

/**
 * Undangan ITAMxBOD 2026 (14 Des 2026) with made-up data, inside the app's frame. ?jawab=hadir|izin opens it
 * already answered, ?tema=terang the light theme, ?panjang=1 a very long name and department, ?tanpa-tokoh=1 the
 * generic silhouette (a person with no tokoh card yet). After "Hadir" the seating plan opens with made-up seats:
 * ?jumlah=22 sets how many sit (incl. 3 hosts), ?kursi=9 which chair is the viewer's (kursi=0: none left for them),
 * ?mbti=0 hides every MBTI (the table not loaded yet); otherwise every fifth person has none, like a daily worker.
 */
export default async function DevItamInvitationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { jawab, tema, panjang, "tanpa-tokoh": tanpa, jumlah, kursi, mbti } = await searchParams;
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
    seatsReady: true,
  };
  const total = Math.max(1, Math.min(40, Number(jumlah) || 22));
  const chair = kursi === undefined ? 9 : Number(kursi);
  // Seats as the panitia would set them: hosts first, a HOD and a Sekretaris, two empty chairs, every third person with no starters.
  const roleAt = (at: number): SeatRole => (at < 2 ? "bod" : at === 2 ? "eo" : at === 5 ? "hod" : at === 6 ? "sekretaris" : "peserta");
  const seats: (SeatOccupant | null)[] = Array.from({ length: Math.min(total, 32) }, (_, at) => at === 12 || at === 13 ? null : ({
    name: SAMPLE_NAMES[at % SAMPLE_NAMES.length], department: at < 3 ? "Executive Office" : "Sales & Marketing", role: roleAt(at),
    mbti: mbti === "0" || at % 5 === 4 ? null : SAMPLE_MBTI[(at * 7) % SAMPLE_MBTI.length],
    starters: at % 3 === 0 ? [] : [
      { label: "Suka dilakukan di luar kerja", lines: at % 2 ? ["Mendaki gunung", "Fotografi"] : ["Memasak", "Bersepeda"] },
      { label: "Hal yang jarang diketahui orang kantor", lines: [at % 2 ? "Pernah jadi penyiar radio kampus." : "Bisa bermain biola sejak SD."] },
    ],
  }));
  const seating: SeatingData = { sessionId: data.sessionId, total: seats.length, mine: chair >= 1 && chair <= seats.length && seats[chair - 1] ? chair - 1 : null, seats };
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-peserta", name: data.person, nickname: "Dewa", department: data.department, roles: [], photo: null }} unread={0} waiting={0} phaseLabel="Pra WAM">
      <Preview data={data} seating={seating} />
    </WamFrame>
  </div>;
}
