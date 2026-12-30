import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { keepPhotoUrls, type BingoLayar } from "./layar";
import { sampleLayar } from "./layar-sample";
import { recapCandidate } from "./peserta/home";
import { mcLine, photoGameDoor, phonesFrom, pressInForce, RECAP_CONTROL, RECAP_GAMES, recapBlocked, recapHeadline, recapOfControl } from "./rekap";
import { sampleRecapTv } from "./rekap-sample";
import { mainWamScreen } from "./screen";
import { mainWamPath } from "@/lib/routes";

const at = (time: string) => `2027-01-06T${time}:00+07:00`;
const iso = (time: string) => new Date(at(time)).toISOString();
const hours = { startsAt: at("16:40"), endsAt: at("19:40"), gate: null };

describe("when a photo game is over", () => {
  it("ends with its session", () => {
    expect(photoGameDoor(hours, Date.parse(at("16:00")))).toEqual({ phase: "belum", closedAt: null });
    expect(photoGameDoor(hours, Date.parse(at("18:00")))).toEqual({ phase: "jalan", closedAt: null });
    expect(photoGameDoor(hours, Date.parse(at("20:00")))).toEqual({ phase: "selesai", closedAt: iso("19:40") });
    expect(photoGameDoor(null, 0).phase).toBe("belum");
  });

  it("ends early when it is locked during its session, but a lock before it ends nothing", () => {
    expect(photoGameDoor({ ...hours, gate: { state: "tutup", at: at("19:00") } }, Date.parse(at("19:10")))).toEqual({ phase: "selesai", closedAt: iso("19:00") });
    expect(photoGameDoor({ ...hours, gate: { state: "tutup", at: at("12:00") } }, Date.parse(at("13:00")))).toEqual({ phase: "belum", closedAt: null });
  });

  it("keeps a recap already told when the panitia locks the game again after the end, and drops it when the game reopens", () => {
    const press = { at: iso("20:00"), seenAt: null };
    const relocked = photoGameDoor({ ...hours, gate: { state: "tutup", at: at("20:30") } }, Date.parse(at("20:40")));
    expect(pressInForce(press, relocked)).toBe(press);
    expect(pressInForce(press, { phase: "jalan", closedAt: null })).toBeNull();
    expect(pressInForce({ at: iso("15:00"), seenAt: null }, relocked)).toBeNull();
  });
});

describe("the phones", () => {
  it("follow the TV by 5 seconds, and go by themselves after 15 without one", () => {
    const pressed = Date.parse(at("20:00"));
    expect(phonesFrom("night-bingo", { at: iso("20:00"), seenAt: new Date(pressed + 3_000).toISOString() })).toBe(pressed + 8_000);
    expect(phonesFrom("night-bingo", { at: iso("20:00"), seenAt: null })).toBe(pressed + 15_000);
    expect(phonesFrom("olympics", { at: iso("20:00"), seenAt: null })).toBe(pressed);
  });

  it("show the last recap on Beranda until its day ends", () => {
    const told = new Map([["guess-the-spot", iso("19:00")], ["night-bingo", iso("20:00")]] as const);
    expect(recapCandidate(told, new Date(at("23:50")))).toMatchObject({ kind: "rekap", game: "night-bingo" });
    expect(recapCandidate(told, new Date("2027-01-07T00:10:00+07:00"))).toBeNull();
  });
});

describe("where the results open", () => {
  it.each(RECAP_GAMES)("%s: its own results page, with the same title", game => {
    const control = RECAP_CONTROL[game];
    expect(mainWamScreen(mainWamPath.gameResults(control))?.title).toBe("Hasil dan rekap");
    // A control with a folder named [..] of its own (game/olympics/[cabang]) would take "hasil" for one of those.
    const own = `src/app/wam/acara/(app)/kelola/game/${control}`;
    const taken = existsSync(own) && readdirSync(own).some(name => name.startsWith("["));
    if (taken) expect(existsSync(`${own}/hasil/page.tsx`)).toBe(true);
  });
});

describe("the button and its words", () => {
  it("waits for the end of the game and for the last photo", () => {
    expect(recapBlocked("night-bingo", "jalan", [])).toMatch(/Tutup gamenya/);
    expect(recapBlocked("night-bingo", "selesai", [{ label: "Foto", value: "2 foto", wait: true }])).toMatch(/Periksa dulu/);
    expect(recapBlocked("night-bingo", "selesai", [{ label: "Foto", value: "Tidak ada", wait: false }])).toBeNull();
  });

  it("counts what everyone did, without a rank or points", () => {
    expect(recapHeadline("night-bingo", { teams: 6, total: 48 })).toBe("48 misi, enam kelompok, satu malam");
    expect(recapHeadline("karaoke", { teams: 6, total: 6, rounds: 2 })).toBe("Enam kelompok, dua putaran, satu panggung");
    expect(mcLine("night-bingo", { teams: 6, total: 48, finished: 3 })).toBe("Malam ini kita menyelesaikan 48 misi. Tiga kelompok menyelesaikan semua misinya. Lihat layar, lalu buka HP kalian.");
    expect(JSON.stringify(sampleRecapTv("karaoke"))).not.toMatch(/peringkat|poin|%/i);
  });

  it("knows a game by the name of its control", () => {
    expect(recapOfControl("bingo")).toBe("night-bingo");
    expect(recapOfControl("vote")).toBeNull();
  });
});

it("a photo on the closing screen keeps the address it was drawn with", () => {
  const view = { ...(sampleLayar("night-bingo", new Date(at("20:00"))) as BingoLayar), closing: sampleRecapTv("night-bingo") };
  const signedAgain = { ...view, closing: { ...view.closing, teams: view.closing.teams.map(team => ({ ...team, photo: team.photo && { ...team.photo, url: `${team.photo.url}?baru` } })) } };
  expect(keepPhotoUrls(view, signedAgain).closing.teams).toEqual(view.closing.teams);
  expect(keepPhotoUrls(null, signedAgain)).toBe(signedAgain);
});
