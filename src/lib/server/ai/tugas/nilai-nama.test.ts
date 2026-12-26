import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantRequest, AssistantResult } from "../assistant";

/* Guess the Person's score: the AI is asked only for what the names cannot decide, and nobody waits when it is away. Names are invented. */
vi.mock("server-only", () => ({}));
vi.mock("../assistant", () => ({ askAssistant: async () => ({ ok: false, reason: "tes", attempts: [] }) }));

const person = { fullName: "Wahyudi Contoh", nickname: "Yudi" };
const says = (text: string) => vi.fn<(request: AssistantRequest) => Promise<AssistantResult>>(async () => ({ ok: true, text, provider: "anthropic", model: "tes", ms: 1, attempts: [] }));
let scoreName: typeof import("./nilai-nama").scoreName;
let scoreIn: typeof import("./nilai-nama").scoreIn;
beforeEach(async () => { vi.resetModules(); ({ scoreName, scoreIn } = await import("./nilai-nama")); });

describe("scoreName", () => {
  it("does not ask the AI for a plain answer", async () => {
    const ask = says('{"nilai": 0}');
    expect(await scoreName("Yudi", person, [], ask)).toBe(70);
    expect(await scoreName("Wahyudi Contoh", person, [], ask)).toBe(100);
    expect(await scoreName("Rina", person, [{ fullName: "Rina Uji", nickname: "Rina" }], ask)).toBe(0);
    expect(ask).not.toHaveBeenCalled();
  });
  it("asks once for the same guess, and sends only the name and the guess", async () => {
    const ask = says('```json\n{"nilai": 70}\n```');
    expect(await scoreName("Yudhi", person, [{ fullName: "Rina Uji", nickname: "Rina" }], ask)).toBe(70);
    expect(await scoreName(" yudhi", person, [], ask)).toBe(70);
    expect(ask).toHaveBeenCalledTimes(1);
    const request = ask.mock.calls[0][0];
    expect(JSON.parse(request.prompt)).toEqual({ namaLengkap: "Wahyudi Contoh", panggilan: "Yudi", tebakan: "yudhi" });
    expect(request.images).toBeUndefined();
  });
  it("falls back to the spelling when the AI is away or says something else, and asks again next time", async () => {
    const away = vi.fn(async (): Promise<AssistantResult> => ({ ok: false, reason: "mati", attempts: [] }));
    expect(await scoreName("Yudy", person, [], away)).toBe(70);
    expect(await scoreName("Yuda", person, [], says("tidak tahu"))).toBe(40);
    expect(await scoreName("Yuda", person, [], vi.fn(async () => { throw new Error("putus"); }))).toBe(40);
    expect(await scoreName("Yuda", person, [], says('{"nilai": 0}'))).toBe(0);
  });
});

describe("scoreNames", () => {
  it("scores two colleagues in any order, and asks the AI only about the slip", async () => {
    const { scoreNames } = await import("./nilai-nama");
    const people = [person, { fullName: "Sekar Uji", nickname: "Sekar" }];
    const ask = says('{"nilai": 40}');
    expect(await scoreNames(["sekar uji", "Yudi"], people, [], ask)).toEqual([100, 70]);
    expect(ask).not.toHaveBeenCalled();
    expect(await scoreNames(["Yudi", "Yudi"], people, [], ask)).toEqual([70, 0]);
    expect(await scoreNames(["Yudi", "Sekkar"], people, [], ask)).toEqual([70, 40]);
  });
});

it("reads the four scores only", () => {
  expect([scoreIn('{"nilai": 100}'), scoreIn('{"nilai":"70"}'), scoreIn('{"nilai": 40}'), scoreIn('{ "nilai" : 0 }'), scoreIn('{"nilai": 90}'), scoreIn("100")]).toEqual([100, 70, 40, 0, 100, null]);
});
