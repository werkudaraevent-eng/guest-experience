import type { Lang } from "./i18n";

/*
 * Dresscode dan bawaan (owner, 23 Des 2026; prototype locked): what to wear at the five activities and what to bring
 * from home. Static content, not a table: it changes only with the deck. The activities' words are written in both
 * languages here (they are content, like a guide); the screen's own words are in the dictionaries (dresscode.*).
 * Photos live in public/wam/dresscode as WebP. `ai`: the photos are AI-made inspiration, so the screen says so.
 */

/** A text in both languages. */
export type DresscodeText = { id: string; en: string };
export const say = (text: DresscodeText, lang: Lang) => (lang === "en" ? text.en : text.id);

export type DresscodePhoto = {
  src: string;
  width: number;
  height: number;
  alt: DresscodeText;
  /** Award Night's examples from the deck: a "Do's" or "Don'ts" tag over the photo. */
  tag?: "do" | "dont";
  /** A landscape slide from the deck (wider frame); portrait otherwise. */
  wide?: boolean;
};

export type DresscodeActivityId = "jalan" | "karaoke" | "sport" | "tb" | "award";

export type DresscodeActivity = {
  /** The anchor of its section on the menu (#jalan) and the key of its chip. */
  id: DresscodeActivityId;
  /** The chip in the row that jumps to the section. */
  chip: DresscodeText;
  /** When it happens, as the agenda says it. */
  when: DresscodeText;
  title: DresscodeText;
  /** The theme in a soft pill. */
  theme: DresscodeText;
  description: DresscodeText;
  photos: DresscodePhoto[];
  /** The photos are AI-made inspiration (the note under them). */
  ai: boolean;
  /** Award Night: how to dress, step by step. */
  steps?: DresscodeText[];
  /** Award Night: what to avoid. */
  avoid?: DresscodeText[];
};

const DIR = "/wam/dresscode";
const portrait = (name: string, alt: DresscodeText): DresscodePhoto => ({ src: `${DIR}/${name}.webp`, width: 600, height: 800, alt });
const slide = (name: string, tag: "do" | "dont"): DresscodePhoto => ({
  src: `${DIR}/${name}.webp`, width: 1000, height: 563, wide: true, tag,
  alt: tag === "do" ? { id: "Contoh gaya yang dianjurkan", en: "An example of a recommended look" } : { id: "Contoh gaya yang dihindari", en: "An example of a look to avoid" },
});

/** Outfit highlights (owner's slide, 30 Dec 2026), above the activities: the moments with an outfit of their own. */
export const DRESSCODE_DAYS: { day: DresscodeText; outfit: DresscodeText; detail: DresscodeText }[] = [
  { day: { id: "Sel, 5 Jan · Kereta dan Karaoke Night", en: "Tue, 5 Jan · Train and Karaoke Night" }, outfit: { id: "Retro 90s", en: "90s retro" },
    detail: { id: "Plus kostum andalanmu untuk tampil di Karaoke Night.", en: "Plus your best costume to perform in at Karaoke Night." } },
  { day: { id: "Kam, 7 Jan pagi · Gelanggang Nusantara", en: "Thu, 7 Jan, morning · Gelanggang Nusantara" }, outfit: { id: "Sporty, siap bertanding", en: "Sporty, ready to compete" },
    detail: { id: "Baju olahraga untuk badminton, basket, dan estafet renang.", en: "Sportswear for badminton, basketball and the swimming relay." } },
  { day: { id: "Kam, 7 Jan malam · Awarding Night", en: "Thu, 7 Jan, evening · Awarding Night" }, outfit: { id: "Wastra Couture", en: "Wastra Couture" },
    detail: { id: "Tampil berwastra dengan gaya kreasimu sendiri.", en: "Wear wastra, styled your own way." } },
  { day: { id: "Jum, 8 Jan · Intention Setting dan pulang", en: "Fri, 8 Jan · Intention Setting and the way home" }, outfit: { id: "Nuansa putih", en: "Shades of white" },
    detail: { id: "Lalu ganti baju nyaman untuk perjalanan pulang.", en: "Then change into comfortable clothes for the way home." } },
];

/** Every other activity. The slide's line also names the 6 Jan afternoon session, which stays out while its spill is closed. */
export const DRESSCODE_OTHER: DresscodeText = {
  id: "Aktivitas lain, dari The Pasar Loop hingga team building, outfit bebas: pilih yang paling nyaman untuk bergerak.",
  en: "For everything else, from The Pasar Loop to team building, wear what you like: whatever is most comfortable to move in.",
};

/** Yang dibawa: `must` is the one with a deadline (shown in the primary tone). */
export const DRESSCODE_PACK: { text: DresscodeText; must?: boolean }[] = [
  { text: { id: "Face recognition KAI · paling lambat 29 Des", en: "KAI face recognition · by 29 Dec at the latest" }, must: true },
  { text: { id: "Identitas diri (KTP)", en: "Identity card (KTP)" } },
  { text: { id: "Koper kabin 16 inch atau ransel, tanpa koper besar", en: "A 16-inch cabin suitcase or a backpack, no large suitcase" } },
  { text: { id: "Baju olahraga", en: "Sportswear" } },
  { text: { id: "Baju dan sepatu cadangan", en: "Spare clothes and shoes" } },
  { text: { id: "Busana Awarding Night", en: "Awarding Night outfit" } },
  { text: { id: "Tumbler", en: "Tumbler" } },
  { text: { id: "Payung atau topi", en: "Umbrella or hat" } },
  { text: { id: "Perlengkapan pribadi dan obat", en: "Personal items and medicine" } },
];

export const DRESSCODE_ACTIVITIES: DresscodeActivity[] = [
  {
    id: "jalan",
    chip: { id: "Perjalanan", en: "Travel" },
    when: { id: "Sel, 5 Jan · kereta ±7,5 jam", en: "Tue, 5 Jan · train, about 7.5 hours" },
    title: { id: "Perjalanan", en: "Travel" },
    theme: { id: "Retro 90s", en: "90s retro" },
    description: { id: "Bergaya retro sejak di kereta: jaket jeans, kaos band, celana jeans, dan sepatu yang enak dipakai jalan. Bawaan secukupnya: koper kabin 16 inch atau ransel yang muat di rak kereta, satu tas jinjing kecil, dan kresek camilan. Koper besar tidak dibawa.", en: "Go retro from the train on: a denim jacket, a band T-shirt, jeans and shoes that are easy to walk in. Pack light: a 16-inch cabin suitcase or a backpack that fits the train rack, one small tote, and a bag of snacks. No large suitcases." },
    photos: [portrait("jalan-retro1", { id: "Contoh outfit Retro 90s dan bawaan perjalanan: jaket jeans, kardigan dan jaket warna blok, celana jeans, koper kabin kecil, ransel, tas jinjing", en: "An example of a 90s retro outfit and luggage: a denim jacket, a colour-block cardigan and jacket, jeans, a small cabin suitcase, a backpack, a tote" }), portrait("jalan-retro2", { id: "Contoh outfit Retro 90s dan bawaan perjalanan: jaket jeans, kardigan dan jaket warna blok, celana jeans, koper kabin kecil, ransel, tas jinjing", en: "An example of a 90s retro outfit and luggage: a denim jacket, a colour-block cardigan and jacket, jeans, a small cabin suitcase, a backpack, a tote" })],
    ai: true,
  },
  {
    id: "karaoke",
    chip: { id: "Karaoke", en: "Karaoke" },
    when: { id: "Sel, 5 Jan · 20.00 · Karaoke Night", en: "Tue, 5 Jan · 20.00 · Karaoke Night" },
    title: { id: "Werkudara Got Talent: Karaoke Night", en: "Werkudara Got Talent: Karaoke Night" },
    theme: { id: "Retro 90s, makin norak makin seru", en: "90s retro, the louder the better" },
    description: { id: "Pakai kostum andalanmu untuk tampil: jaket parasut warna neon, jaket jeans kebesaran, kemeja motif ramai, topi bucket, dan kacamata retro. Kompak satu kelompok lebih seru.", en: "Wear your best costume to perform in: a neon windbreaker, an oversized denim jacket, a loud patterned shirt, a bucket hat and retro glasses. Matching as a group is even more fun." },
    photos: [portrait("karaoke1", { id: "Contoh gaya retro 90s", en: "An example of a 90s retro look" }), portrait("karaoke2", { id: "Contoh gaya retro 90s", en: "An example of a 90s retro look" })],
    ai: true,
  },
  {
    id: "sport",
    chip: { id: "Sport", en: "Sport" },
    when: { id: "Kam, 7 Jan · 06.00 · Gelanggang Nusantara", en: "Thu, 7 Jan · 06.00 · Gelanggang Nusantara" },
    title: { id: "Werkudara Got Talent: Gelanggang Nusantara", en: "Werkudara Got Talent: Gelanggang Nusantara" },
    theme: { id: "Sporty, siap bertanding", en: "Sporty, ready to compete" },
    description: { id: "Baju olahraga untuk badminton, basket, dan estafet renang: kaos yang menyerap keringat, celana training atau legging, sepatu olahraga, dan tumbler.", en: "Sportswear for badminton, basketball and the swimming relay: a sweat-wicking T-shirt, track pants or leggings, sports shoes and a tumbler." },
    photos: [portrait("sport2", { id: "Contoh baju olahraga", en: "An example of sportswear" }), portrait("sport1", { id: "Contoh baju olahraga", en: "An example of sportswear" })],
    ai: true,
  },
  {
    id: "tb",
    chip: { id: "Team building", en: "Team building" },
    when: { id: "Rab, 6 Jan dan Kam, 7 Jan · The Pasar Loop, BNS Bingo Thriller, Jatim Park Time Bank Race", en: "Wed, 6 Jan and Thu, 7 Jan · The Pasar Loop, BNS Bingo Thriller, Jatim Park Time Bank Race" },
    title: { id: "Team building", en: "Team building" },
    // Owner, 30 Dec 2026: free to choose (29 Dec: rapi santai).
    theme: { id: "Outfit bebas", en: "Wear what you like" },
    description: { id: "Pilih yang paling nyaman untuk bergerak dan naik wahana, dengan sepatu yang enak dipakai jalan. Bawa baju dan sepatu cadangan kalau hujan.", en: "Choose whatever is most comfortable to move in and to ride in, with shoes you can walk in all day. Bring spare clothes and shoes in case it rains." },
    photos: [portrait("tb1", { id: "Contoh pakaian santai untuk team building", en: "An example of casual clothes for team building" }), portrait("tb2", { id: "Contoh pakaian santai untuk team building", en: "An example of casual clothes for team building" })],
    ai: true,
  },
  {
    id: "award",
    chip: { id: "Awarding Night", en: "Awarding Night" },
    when: { id: "Kam, 7 Jan · 18.00", en: "Thu, 7 Jan · 18.00" },
    title: { id: "Wastra Couture Awarding Night", en: "Wastra Couture Awarding Night" },
    theme: { id: "Wastra Couture · Wastra Goes Global", en: "Wastra Couture · Wastra Goes Global" },
    description: { id: "Tampil berwastra dengan gaya kreasimu sendiri. Batik, tenun, lurik, atau songket jadi pusat penampilanmu, bergaya runway atau red carpet.", en: "Wear wastra, styled your own way. Batik, tenun, lurik or songket is the centre of your look, styled for the runway or the red carpet." },
    photos: [
      { src: `${DIR}/award-hero.webp`, width: 1000, height: 869, alt: { id: "Inspirasi Wastra Couture", en: "Wastra Couture inspiration" } },
      slide("award-do1", "do"), slide("award-do2", "do"), slide("award-dont1", "dont"), slide("award-dont2", "dont"),
    ],
    ai: false,
    steps: [
      { id: "Pilih wastramu: batik, tenun, lurik, atau songket.", en: "Choose your wastra: batik, tenun, lurik or songket." },
      { id: "Pilih satu jurus styling: draping, layering, outer statement, atau tailoring.", en: "Choose one styling move: draping, layering, a statement outer or tailoring." },
      { id: "Sesuaikan dengan dirimu: jas, gaun, hijab, atau kebaya modern, dengan alas kaki formal.", en: "Make it yours: a suit, a gown, a hijab or a modern kebaya, with formal footwear." },
      { id: "Tambahkan aksen personal: warna MBTI-mu dan aksesori statement.", en: "Add a personal accent: your MBTI colour and a statement accessory." },
    ],
    avoid: [
      { id: "Kain dengan kemeja harian dan sneakers", en: "Fabric with an everyday shirt and sneakers" },
      { id: "Tunik kantor dan batik seragam", en: "An office tunic or uniform batik" },
      { id: "Tenun dengan kaos, outer akhir pekan", en: "Tenun with a T-shirt and a weekend outer" },
      { id: "Kebaya klasik tanpa sentuhan baru", en: "A classic kebaya with nothing new added" },
    ],
  },
];

/** The photos on Beranda's card: one of Karaoke, Sport and Award Night (prototype). */
export const DRESSCODE_THUMBS = ["karaoke1", "sport2", "award-hero"].map(name => `${DIR}/${name}.webp`);

/**
 * The menu's section for an agenda entry, from its title (Detail sesi's "Lihat contoh gaya"); null when no
 * activity matches, and the link then opens the menu at the top. Only the title is read: nothing else is guessed.
 */
export function dresscodeActivityFor(title: string): DresscodeActivityId | null {
  const text = title.toLowerCase();
  if (/award(ing)? night|\bgala\b/.test(text)) return "award";
  if (/karaoke/.test(text)) return "karaoke";
  if (/time[- ]?bank|team building|theme park|wahana|bingo|pasar loop/.test(text)) return "tb";
  if (/gelanggang|\bsport\b|olahraga|senam|fun run|yoga/.test(text)) return "sport";
  if (/kereta|keberangkatan|berangkat|perjalanan/.test(text)) return "jalan";
  return null;
}
