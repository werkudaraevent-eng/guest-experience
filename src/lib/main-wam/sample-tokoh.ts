import type { CardSummary } from "@/lib/pra-wam/card-face";
import { TEAM_ROLES } from "./peran-tim";
import { samplePeopleList } from "./sample";
import type { TokohEntry } from "./tokoh";

/* Made-up people with cards whose pictures ship with the app, for the dev-preview and tests. */

type Tier = [key: string, name: string, color: string, sort: number];
const COMMON: Tier = ["common", "Common", "#AEB7C7", 0], RARE: Tier = ["rare", "Rare", "#449DFF", 2], LEGENDARY: Tier = ["legendary", "Legendary", "#FFC94A", 4];
const CARDS: [figure: string, name: string, kind: string, colors: [string, string], tier: Tier][] = [
  ["marie-curie", "Marie Curie", "Ahli Siasat", ["#3A6FBF", "#1B2C66"], RARE],
  ["edmund-hillary", "Edmund Hillary", "Garda Depan", ["#C2303F", "#6E1023"], COMMON],
  ["ki-hajar-dewantara", "Ki Hajar Dewantara", "Penjaga Damai", ["#5BB37C", "#256B44"], COMMON],
  ["freddie-mercury", "Freddie Mercury", "Bard Penghibur", ["#F08A3C", "#A9461A"], LEGENDARY],
  ["ada-lovelace", "Ada Lovelace", "Ahli Siasat", ["#3A6FBF", "#1B2C66"], COMMON],
  ["jane-goodall", "Jane Goodall", "Penyembuh Hati", ["#F2A38A", "#B9563F"], RARE],
];
const MBTI = ["ENFP", "ISTJ", "INFJ", null, "ESTP", "INTJ"];

const cardOf = ([key, name, kind, colors, [tier, tierName, color, sort]]: (typeof CARDS)[number], serial: number): CardSummary => ({
  name, kind, tier: tierName,
  face: {
    serial, trial: false, character: { name: kind, class: kind, image: null }, tier: { key: tier, name: tierName, color, sort }, background: { image: null }, stickers: [],
    figure: { name, image: `/figur/${sort === 4 ? "leg/" : ""}${key}.webp`, legend: sort === 4 }, colors,
  },
});

export const sampleTokoh = (): TokohEntry[] => samplePeopleList().slice(0, CARDS.length).map((person, index) => ({
  id: person.id, name: person.name, department: person.department, photo: person.photo ?? null, me: index === 0,
  mbti: MBTI[index], role: index === 4 ? null : TEAM_ROLES[index], card: cardOf(CARDS[index], index + 1),
}));
