import type { FreeVenue } from "./foto-bebas";

/*
 * Every attraction of the two places, for "Wahana lain": the screen shows those that are not on the board or in the
 * slots, with what one does there (owner, 29 Dec 2026). Names, limits and which are for children: the places' own
 * pages, jtp.id/bns and jtp.id/jatimpark1, read 29 Dec 2026. `no`: why a photo there brings no points; paid rides are
 * the owner's rule (28 Dec 2026), the wet ones are in the event's deck. Pure.
 */
export type OtherRide = { name: string; about: string; limit?: string; no?: "berbayar" | "khusus anak" | "basah" };

export const OTHER_RIDES: Record<FreeVenue, readonly OtherRide[]> = {
  bns: [
    { name: "Mega Disco", about: "Cakram besar yang berputar di lintasan melengkung." },
    { name: "Rodeo", about: "Bertahan selama mungkin di atas banteng mekanis.", limit: "Maks. 65 kg" },
    { name: "Aero Test", about: "Lengan besar yang memutar penumpang 360 derajat." },
    { name: "Megamix", about: "Diputar dari tiga arah sampai kepala di bawah." },
    { name: "Drop N’ Twist", about: "Naik ke puncak menara, lalu jatuh sambil berputar." },
    { name: "Matterhorn", about: "Meluncur cepat seperti menuruni lereng bersalju." },
    { name: "Gravitron", about: "Putaran cepat yang menempelkan badan ke dinding." },
    { name: "Flying Swinger", about: "Berputar dan berayun di ketinggian." },
    { name: "Maze of Horror", about: "Labirin cermin bertema horor." },
    { name: "Rumah Hantu", about: "Lorong gelap dengan hantu di tiap sudut." },
    { name: "Berburu Hantu", about: "Naik kereta melewati lorong gelap penuh kejutan." },
    { name: "Witch Castle", about: "Menjelajahi lorong gelap di kastil penyihir." },
    { name: "Sepeda Udara", about: "Mengayuh sepeda di rel setinggi 10 meter." },
    { name: "Air Bus", about: "Bus terbang untuk melihat lampu Kota Batu." },
    { name: "Little Chicken Run", about: "Wahana baru untuk segala usia." },
    { name: "Trampoline", about: "Melompat diiringi musik." },
    { name: "Merry Go Round", about: "Komidi putar dengan kuda-kudaan." },
    { name: "Cinema 4D", about: "Film 3D dengan efek khusus." },
    { name: "Rumah Kaca", about: "Mencari jalan keluar di antara cermin." },
    { name: "Trick Art", about: "Berpose seolah masuk ke lukisan 3D." },
    { name: "Lampion Garden", about: "Berjalan dan berfoto di antara lampion." },
    { name: "Air Mancur", about: "Pancuran air yang menari mengikuti lagu." },
    { name: "Gokart", about: "Balapan di lintasan berkelok.", no: "berbayar" },
    { name: "Mini Bumper Car", about: "Bom-bom car bertema satwa.", no: "khusus anak" },
  ],
  jtp1: [
    { name: "Gyroscope", about: "Berputar 360 derajat di dalam cincin.", limit: "Min. 150 cm, maks. 80 kg" },
    { name: "Flying Tornado", about: "Formasi putarannya berubah setiap detik." },
    { name: "Superman Coaster", about: "Liukan tajam dan lintasan memutar." },
    { name: "Himalaya Coaster", about: "Menembus perut gunung, lalu meluncur keluar dari gua." },
    { name: "Gold Mining Coaster", about: "Keretanya berputar dan arahnya sulit ditebak." },
    { name: "Enterprise Ride", about: "Berputar sampai 50 km per jam.", limit: "Min. 120 cm, maks. 75 kg" },
    { name: "Sky Swinger", about: "Berayun berdua di ketinggian lebih dari 15 meter." },
    { name: "Dragon Coaster", about: "Kereta naga dua putaran." },
    { name: "Scream Tower", about: "Naik ke puncak menara, lalu siap berteriak." },
    { name: "Sky Ride", about: "Keliling taman dari atas dengan pemandangan gunung." },
    { name: "Science Center", about: "Mencoba alat peraga fisika, kimia, dan biologi." },
    { name: "Galeri Etnik", about: "Alat musik, pakaian, dan rumah adat Nusantara." },
    { name: "Rumah Adat Madura", about: "Simbol dan artefak budaya Madura." },
    { name: "Indonesia Heritage Museum", about: "Koleksi topeng, senjata tradisional, dan benda antik." },
    { name: "Waterboom", about: "Seluncuran air dan ember tumpah.", no: "basah" },
    { name: "Funtastic Swimming Pool", about: "Kolam arus dan ketangkasan di atas air.", no: "basah" },
    { name: "Ulat Coaster", about: "Coaster ringan.", limit: "Di bawah 5 tahun", no: "khusus anak" },
    { name: "Children Playground", about: "Prosotan dan arena bermain.", limit: "Maks. 12 tahun", no: "khusus anak" },
    { name: "Happy Boat", about: "Mengemudikan perahu kecil.", limit: "3 sampai 7 tahun", no: "khusus anak" },
    { name: "Mini Train", about: "Kereta kecil.", limit: "3 sampai 10 tahun", no: "khusus anak" },
    { name: "Convoy Car", about: "Konvoi mobil kecil.", no: "khusus anak" },
    { name: "Froggy", about: "Melompat seperti katak.", no: "khusus anak" },
  ],
};

/** "Kora-Kora", "kora kora" and "KORA KORA" are one ride. */
export const rideKey = (name: string): string => name.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The app's own names for a square or a ride, one by one: "Rumah Kaca atau Maze of Horror", "Berburu Hantu (Ghost Hunter)". */
const partsOf = (listed: string) => listed.split(/ atau |[()]/i).map(rideKey).filter(Boolean);

/** Whether this ride is on the app's list. A known attraction also counts inside a longer name ("Trick Art Gallery"). */
export function isListed(venue: FreeVenue, name: string, listed: readonly string[]): boolean {
  const key = rideKey(name);
  const known = OTHER_RIDES[venue].some(ride => rideKey(ride.name) === key);
  return listed.some(item => partsOf(item).some(part => part === key || (known && part.includes(key))));
}

const WHY = { berbayar: "berbayar di luar tiket", "khusus anak": "khusus anak-anak", basah: "membuat basah sampai akhir acara" } as const;
/** Why a photo there brings no points, or null. */
export function noPoints(venue: FreeVenue, name: string): string | null {
  const ride = OTHER_RIDES[venue].find(item => rideKey(item.name) === rideKey(name));
  return ride?.no ? `${ride.name} tidak dihitung karena ${WHY[ride.no]}. Pilih wahana lain.` : null;
}

/** The attractions outside the app's list: those that bring points, and those that do not. */
export function otherRides(venue: FreeVenue, listed: readonly string[]): { open: OtherRide[]; closed: OtherRide[] } {
  const rest = OTHER_RIDES[venue].filter(ride => !isListed(venue, ride.name, listed));
  return { open: rest.filter(ride => !ride.no), closed: rest.filter(ride => ride.no) };
}
