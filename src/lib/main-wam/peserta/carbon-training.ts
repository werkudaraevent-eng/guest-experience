import { CARBON_FACTORS } from "../panitia/carbon";
import { number, type Lang } from "../i18n";
import { carbonCatalog, type CatalogKey } from "./carbon";
import { CARBON_EXTRA_LIMIT, CARBON_OWN_MAX_KM, kgText, personalCarbonEstimate, personalCarbonView, personalFigure, type PersonalCarbonData, type PersonalCarbonResult, type PersonalCarbonView } from "./carbon-saya";
import { calculatorTiles, type OwnTrip } from "@/lib/pra-wam/carbon";

/*
 * Training for Jejak karbon (KONTRAK 44, 2 Dec 2026): the Panduan topic "Jejak karbon" (a built-in topic of the Panduan
 * list, the slug below) and the first-time tour on the Jejak karbon screen. Pure.
 *
 * Content truth: every number in the guide is computed here from CARBON_FACTORS and the calculator's own functions
 * (personalCarbonEstimate, calculatorTiles), never typed in the texts. The texts take them as {variables}. A test
 * (carbon-training.test.ts) recounts the example by hand from the factors, so a changed factor or rule changes the
 * guide with it, and a changed calculation that the guide no longer matches fails the test.
 */

/** The slug of the built-in Panduan topic (/saya/panduan/jejak-karbon). */
export const CARBON_GUIDE_SLUG = "jejak-karbon";

/** The screens of the guide, one idea each. */
export const TRAINING_STEPS = ["apa", "kartu", "panitia", "isi", "sendiri", "detail", "langkah", "tanya", "cek"] as const;
export type TrainingStep = (typeof TRAINING_STEPS)[number];

/** The tour on the Jejak karbon screen: remembered on this phone once seen. */
export const CARBON_TOUR_KEY = "mw-karbon-tur-v1";
export const TOUR_STEPS = ["angka", "ubin", "rincian", "panduan"] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

/** The "Cek pemahaman" questions (tap to reveal; no score, no points). */
export const QUIZ_KEYS = ["own", "trip", "unsaved"] as const;
/** The common questions. */
export const FAQ_KEYS = ["different", "change", "use", "approx", "pay"] as const;

/*
 * The worked example: one made-up participant ("contoh"), counted by the same function the screen uses.
 * Two train legs of 520 km, 3 nights in a room for two, 8 meals; then what they told: 5 bottles, 20 laptop
 * hours, 6 phone charges. The own-trip example is a person who drives from Magelang, 120 km each way, round trip.
 */
export const EXAMPLE_DATA: PersonalCarbonData = {
  legs: [{ mode: "kereta", km: 520, sharedBy: 1, listed: true }, { mode: "kereta", km: 520, sharedBy: 1, listed: true }],
  nights: 3, roomOccupants: 2, meals: 8, hotelAverageKg: 0, hotelFromBills: false,
};
export const EXAMPLE_ANSWER = { own: null, bottles: 5, laptopHours: 20, phoneCharges: 6 } as const;
export const EXAMPLE_OWN: OwnTrip = { from: "Magelang", mode: "mobil", km: 120, roundTrip: true };

export type TrainingRowKey = "perjalanan" | "kamar" | "makan" | "botol" | "laptop" | "hp" | "sendiri";
export type TrainingRow = {
  key: TrainingRowKey;
  kg: number;
  /** "17 kg", "0,5 kg": as the tile shows it. */
  kgText: string;
  /** The {variables} of the row's calculation line, in the language's number style. */
  vars: Record<string, string>;
};

export type TrainingExample = {
  rows: Record<TrainingRowKey, TrainingRow>;
  /** The whole example person: the card's view and figure. */
  view: Extract<PersonalCarbonView, { kind: "ada" }>;
  result: PersonalCarbonResult;
  total: { value: string; unit: string };
  /** The three small things together ("1,2 kg"). */
  extrasText: string;
  /** The own trip's total km, both ways. */
  ownKm: number;
  /** The own-trip example in words: where from and how far one way. */
  own: { from: string; oneWay: string };
  /** Facts the texts name, formatted. */
  facts: {
    /** Factor values as the Katalog emisi shows them. */
    factor: Record<CatalogKey, string>;
    /** The factor the grid (PLN Jawa-Bali) is counted with, "0,87". */
    grid: string;
    limits: { bottles: string; laptopHours: string; phoneCharges: string; km: string };
    /** Number of rows in Katalog emisi. */
    catalogSize: string;
  };
};

const FIXED = new Date("2027-01-04T21:00:00+07:00");

/** The example in a language: figures, calculation variables and facts. Pure, and the one place the guide's numbers come from. */
export function trainingExample(lang: Lang = "id"): TrainingExample {
  const f = CARBON_FACTORS;
  const n = (value: number, digits = 0) => number(lang, value, digits);
  const result = personalCarbonEstimate(EXAMPLE_DATA, EXAMPLE_ANSWER);
  const view = personalCarbonView(result, null, FIXED, lang);
  if (view.kind !== "ada") throw new Error("the training example has nothing to count");
  const catalog = Object.fromEntries(carbonCatalog(lang).map(row => [row.key, row.value])) as Record<CatalogKey, string>;
  const own = personalCarbonEstimate({ ...EXAMPLE_DATA, legs: [] }, { ...EXAMPLE_ANSWER, bottles: 0, laptopHours: 0, phoneCharges: 0, own: EXAMPLE_OWN });
  const ownKm = EXAMPLE_OWN.km * (EXAMPLE_OWN.roundTrip ? 2 : 1);
  const tiles = calculatorTiles({ legs: [], nights: 0, roomOccupants: 1, meals: 0, bottles: EXAMPLE_ANSWER.bottles, laptopHours: EXAMPLE_ANSWER.laptopHours, phoneCharges: EXAMPLE_ANSWER.phoneCharges });
  const row = (key: TrainingRowKey, kg: number, vars: Record<string, string>): TrainingRow => ({ key, kg, kgText: kgText(kg, lang), vars });
  const extras = tiles.botol + tiles.laptop + tiles.hp;
  return {
    result, view, total: personalFigure(result.kg, lang), extrasText: kgText(extras, lang), ownKm, own: { from: EXAMPLE_OWN.from, oneWay: n(EXAMPLE_OWN.km) },
    rows: {
      perjalanan: row("perjalanan", result.tiles.perjalanan, { km: n(result.basis.legKm), factor: catalog.kereta }),
      kamar: row("kamar", result.tiles.kamar, { nights: n(EXAMPLE_DATA.nights), factor: catalog.hotel, people: n(EXAMPLE_DATA.roomOccupants) }),
      makan: row("makan", result.tiles.makan, { n: n(EXAMPLE_DATA.meals), factor: catalog.makan }),
      botol: row("botol", tiles.botol, { n: n(EXAMPLE_ANSWER.bottles), factor: catalog.botol }),
      laptop: row("laptop", tiles.laptop, { n: n(EXAMPLE_ANSWER.laptopHours), kwh: catalog.laptop, grid: catalog.listrik }),
      hp: row("hp", tiles.hp, { n: n(EXAMPLE_ANSWER.phoneCharges), kwh: catalog.hp, grid: catalog.listrik }),
      sendiri: row("sendiri", own.tiles.perjalanan, { km: n(ownKm), factor: catalog.mobil }),
    },
    facts: {
      factor: catalog, grid: n(f.listrikPerKwh, 2),
      limits: { bottles: n(CARBON_EXTRA_LIMIT.bottles), laptopHours: n(CARBON_EXTRA_LIMIT.laptopHours), phoneCharges: n(CARBON_EXTRA_LIMIT.phoneCharges), km: n(CARBON_OWN_MAX_KM) },
      catalogSize: n(carbonCatalog(lang).length),
    },
  };
}

/** Which tour steps can be shown: those whose part is on the screen (a person with nothing counted yet has no card or tiles). */
export const tourStepsFor = (present: Partial<Record<TourStep, boolean>>): TourStep[] => TOUR_STEPS.filter(step => present[step]);
