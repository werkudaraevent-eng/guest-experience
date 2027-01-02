import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { TravelScreen } from "@/components/main-wam/peserta/saya/TravelScreen";
import { TravelSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { t } from "@/lib/main-wam/i18n";
import { contactLinks } from "@/lib/main-wam/peserta/contact";
import { seatMapsOf } from "@/lib/main-wam/peserta/seat-map";
import { directionLabel, travelDirection, travelSteps } from "@/lib/main-wam/peserta/travel";
import { samplePeople, samplePeopleList, sampleSeats, sampleSettings, sampleTrips } from "@/lib/main-wam/sample";
import type { MwTripSeat } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { previewTime, previewViewer } from "../sample";

export const dynamic = "force-dynamic";

/** Detail kursi there and back: the viewer in an eksekutif coach, with the sample people around and in a second coach. */
function previewSeatMaps(meId: string) {
  const people = samplePeopleList().filter(person => person.id !== meId);
  const trains = sampleTrips.filter(trip => trip.kind === "kereta").map(trip => ({ ...trip, detail: "KA (contoh) · Eksekutif" }));
  const seats = trains.flatMap((trip, back): MwTripSeat[] => {
    const codes = ["12B", "12D", "11A", "11B", "11C", "11D", "13B", "13C", "13D", "10A", "10B"];
    const own = back ? "12C" : "12A";
    return [
      { tripId: trip.id, employeeId: meId, seat: `Gerbong EKS-4 · Kursi ${own}`, vehicle: "" },
      ...people.map((person, index) => ({ tripId: trip.id, employeeId: person.id, vehicle: "", seat: codes[index] ? `Gerbong EKS-4 · Kursi ${codes[index]}` : `Gerbong EKS-3 · Kursi ${index - codes.length + 1}A` })),
    ];
  });
  // The ticket says the same seat there, and another one on the way back.
  const tickets = Object.fromEntries(trains.map(trip => [trip.id, { [meId]: "Gerbong EKS-4 · Kursi 12A" }]));
  return seatMapsOf(trains, seats, meId, new Map(samplePeopleList().map(person => [person.id, { name: person.name, department: person.department ?? "" }])), {}, tickets);
}

/** L03 Perjalanan with sample data (dev-preview): ?arah=pulang, ?status=memuat|kosong|berubah, ?waktu=. */
export default async function PreviewTravel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const now = previewTime({ waktu: params.waktu ?? "berangkat" });
  if (params.status === "memuat") return <Frame path={mainWamPath.travel()} now={now} lang={lang}><TravelSkeleton /></Frame>;
  const viewer = previewViewer("peserta");
  const trips = params.status === "kosong" ? [] : sampleTrips;
  const seats = sampleSeats.filter(seat => seat.employeeId === viewer.id);
  const bima = { id: samplePeople.bima.id, name: "Bima", role: t(lang, "peserta.travel.roleCoordinator"), photo: null, ...contactLinks("0800-0000-0003") };
  return <Frame path={mainWamPath.travel()} now={now} lang={lang}>
    <TravelScreen initial={travelDirection(params.arah, now, sampleSettings().event)}
      labels={{ berangkat: directionLabel("berangkat", sampleTrips, lang), pulang: directionLabel("pulang", sampleTrips, lang) }}
      steps={{ berangkat: travelSteps(trips, seats, "berangkat", viewer.room, lang), pulang: travelSteps(trips, seats, "pulang", viewer.room, lang) }}
      coordinators={{ berangkat: bima, pulang: bima }} changed={params.status === "berubah" ? { berangkat: t(lang, "peserta.travel.gatherChanged", { time: lang === "en" ? "05:45" : "05.45" }) } : {}} migrated seatMaps={previewSeatMaps(viewer.id)} />
  </Frame>;
}
