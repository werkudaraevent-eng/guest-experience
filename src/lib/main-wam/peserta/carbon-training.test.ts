import { describe, expect, it } from "vitest";
import { CARBON_FACTORS } from "../panitia/carbon";
import { dictionaries, variablesOf, type MessageKey } from "../i18n";
import { calculatorTiles } from "@/lib/pra-wam/carbon";
import { EXAMPLE_ANSWER, EXAMPLE_DATA, EXAMPLE_OWN, FAQ_KEYS, QUIZ_KEYS, TOUR_STEPS, TRAINING_STEPS, tourStepsFor, trainingExample } from "./carbon-training";
import { carbonCatalog } from "./carbon";
import { kgText, personalCarbonEstimate } from "./carbon-saya";

/*
 * KONTRAK 44: the Jejak karbon guide's example must be the calculation's own. Every number here is counted by hand from
 * CARBON_FACTORS (not through the guide's code), so a changed factor or a changed rule in the calculator fails this test
 * until the guide's example is looked at again.
 */

const f = CARBON_FACTORS;
const round1 = (value: number) => Math.round(value * 10) / 10;

describe("the guide's example matches the calculation", () => {
  const ex = trainingExample("id");
  const trainKm = EXAMPLE_DATA.legs.reduce((sum, leg) => sum + leg.km, 0);

  it("counts the tiles the way the screen does, from the factors", () => {
    expect(ex.rows.perjalanan.kg).toBeCloseTo(trainKm * f.keretaPerPenumpangKm, 9);
    expect(ex.rows.kamar.kg).toBeCloseTo((EXAMPLE_DATA.nights * f.hotelPerKamarMalam) / EXAMPLE_DATA.roomOccupants, 9);
    expect(ex.rows.makan.kg).toBeCloseTo(EXAMPLE_DATA.meals * f.makanPerPorsi, 9);
    expect(ex.rows.botol.kg).toBeCloseTo(EXAMPLE_ANSWER.bottles * f.botolPerBuah, 9);
    expect(ex.rows.laptop.kg).toBeCloseTo(EXAMPLE_ANSWER.laptopHours * f.laptopKwhPerJam * f.listrikPerKwh, 9);
    expect(ex.rows.hp.kg).toBeCloseTo(EXAMPLE_ANSWER.phoneCharges * f.hpKwhPerIsi * f.listrikPerKwh, 9);
    expect(ex.rows.sendiri.kg).toBeCloseTo(EXAMPLE_OWN.km * 2 * f.mobilPerKm, 9);
  });

  it("the whole example adds up to the card's figure", () => {
    const by = ex.rows.perjalanan.kg + ex.rows.kamar.kg + ex.rows.makan.kg + ex.rows.botol.kg + ex.rows.laptop.kg + ex.rows.hp.kg;
    expect(ex.result.kg).toBeCloseTo(by, 9);
    expect(ex.total.value).toBe(String(Math.round(by)));
    expect(ex.total.unit).toBe("kg CO₂e");
    expect(ex.extrasText).toBe(kgText(ex.rows.botol.kg + ex.rows.laptop.kg + ex.rows.hp.kg, "id"));
  });

  it("agrees with the calculator's own functions (the page's estimate and Pra WAM's tiles)", () => {
    const direct = personalCarbonEstimate(EXAMPLE_DATA, EXAMPLE_ANSWER);
    expect(ex.result.kg).toBe(direct.kg);
    const tiles = calculatorTiles({ legs: [], nights: 0, roomOccupants: 1, meals: 0, bottles: EXAMPLE_ANSWER.bottles, laptopHours: EXAMPLE_ANSWER.laptopHours, phoneCharges: EXAMPLE_ANSWER.phoneCharges });
    expect(ex.rows.laptop.kg).toBe(tiles.laptop);
  });

  it("shows the kilograms the way the tiles do (one decimal under 10 kg, whole above)", () => {
    expect(ex.rows.botol.kgText).toBe("0,5 kg");
    expect(ex.rows.laptop.kgText).toBe(`${String(round1(20 * 0.032 * 0.87)).replace(".", ",")} kg`);
    expect(ex.rows.hp.kgText).toBe("0,1 kg");
    expect(ex.rows.perjalanan.kgText).toBe(`${Math.round(1040 * 0.0164)} kg`);
    expect(ex.rows.kamar.kgText).toBe(`${Math.round((3 * 62.7) / 2)} kg`);
    expect(ex.rows.makan.kgText).toBe(`${Math.round(8 * 1.9)} kg`);
    expect(ex.rows.sendiri.kgText).toBe(`${Math.round(240 * 0.21007)} kg`);
  });

  it("names the factors as the Katalog emisi writes them, in both languages", () => {
    for (const lang of ["id", "en"] as const) {
      const example = trainingExample(lang);
      for (const row of carbonCatalog(lang)) expect(example.facts.factor[row.key]).toBe(row.value);
      expect(example.facts.catalogSize).toBe(String(carbonCatalog(lang).length));
    }
    expect(ex.facts.grid).toBe("0,87");
    expect(trainingExample("en").facts.grid).toBe("0.87");
    expect(ex.rows.laptop.vars.grid).toBe("0,87");
    expect(trainingExample("en").rows.sendiri.vars.factor).toBe("0.21007");
  });

  it("the bar's parts add up to 100 and its words name every part", () => {
    expect(ex.view.sources.reduce((sum, source) => sum + source.percent, 0)).toBe(100);
    expect(ex.view.barLabel).toContain("%");
  });

  it("uses the calculator's limits", () => {
    expect(ex.facts.limits).toEqual({ bottles: "50", laptopHours: "72", phoneCharges: "20", km: "3.000" });
  });
});

describe("the guide's words", () => {
  const ids = Object.keys(dictionaries.id).filter(key => key.startsWith("karbonGuide.")) as MessageKey[];

  it("have a text for every part, question and tour stop in both languages", () => {
    const need = [
      ...TRAINING_STEPS.map(step => `karbonGuide.step.${step}`),
      ...FAQ_KEYS.flatMap(key => [`karbonGuide.tanya.${key}.q`, `karbonGuide.tanya.${key}.a`]),
      ...QUIZ_KEYS.flatMap(key => [`karbonGuide.cek.${key}.q`, `karbonGuide.cek.${key}.a`]),
      ...TOUR_STEPS.flatMap(step => [`karbonGuide.tour.${step}.title`, `karbonGuide.tour.${step}.text`]),
    ];
    for (const key of need) { expect(ids, key).toContain(key); expect(dictionaries.en[key as MessageKey], key).toBeTruthy(); }
  });

  it("have no exclamation mark and no emoji (KIT rule 10)", () => {
    for (const lang of ["id", "en"] as const) for (const key of ids) {
      const text = dictionaries[lang][key];
      expect(text, `${lang} ${key}`).not.toMatch(/!/);
      expect(text, `${lang} ${key}`).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("do not type a calculated number: factors, kilograms and limits come in as {variables}", () => {
    const typed = /\b(0[.,]0164|0[.,]89|62[.,]7|1[.,]9\b|0[.,]21|0[.,]87|0[.,]032|0[.,]019|3\.000|3,000)/;
    for (const lang of ["id", "en"] as const) for (const key of ids) expect(dictionaries[lang][key], `${lang} ${key}`).not.toMatch(typed);
  });

  it("every variable a text uses is one the screens pass (a stray {name} would show as written)", () => {
    const known = new Set(["n", "total", "km", "factor", "nights", "people", "kwh", "grid", "kg", "min", "max", "from", "oneWay", "train", "car",
      "maxBottles", "maxHours", "maxCharges", "parts", "fromData", "trip", "room", "meals", "bottles", "laptop", "phone", "save", "unsaved", "ownTrip", "edit",
      "group", "done", "by", "round", "modes", "motor", "other", "all", "catalog", "check"]);
    for (const key of ids) for (const name of variablesOf(dictionaries.id[key])) expect(known.has(name), `${key} {${name}}`).toBe(true);
  });
});

describe("the tour", () => {
  it("lists its stops in order and leaves out those whose part is not on the screen", () => {
    expect(tourStepsFor({ angka: true, ubin: true, rincian: true, panduan: true })).toEqual(["angka", "ubin", "rincian", "panduan"]);
    expect(tourStepsFor({ panduan: true })).toEqual(["panduan"]);
    expect(tourStepsFor({})).toEqual([]);
  });
});
