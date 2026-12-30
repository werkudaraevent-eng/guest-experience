import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mainWamPath } from "@/lib/routes";
import { gameLock, LOCK_GAMES, lockText } from "./kunci";
import { gameOfLink, hiddenPractice, PRACTICE_GAMES, practiceTitle, practiceUntil, practising, triesGame, type Practices } from "./latihan";

const at = (time: string) => Date.parse(`2027-01-05T${time}:00+07:00`);
const iso = (time: string) => new Date(at(time)).toISOString();
const session = { startsAt: iso("20:00"), endsAt: iso("22:00") };

describe("how long a practice lasts", () => {
  it("ends half an hour before the session, after 12 hours at the latest, and does not start too near it", () => {
    expect(practiceUntil(session, at("10:00"))).toBe(at("19:30"));
    expect(practiceUntil(session, at("00:00"))).toBe(at("12:00"));
    expect(practiceUntil(session, at("19:10"))).toBeNull();
    expect(practiceUntil(session, at("21:00"))).toBeNull();
    expect(practiceUntil(null, at("10:00"))).toBe(at("22:00"));
  });
});

describe("who is in a practice", () => {
  const latihan: Practices = { karaoke: { at: iso("10:00"), until: "2099-01-01T00:00:00.000Z" }, vote: { at: iso("10:00"), until: "2020-01-01T00:00:00.000Z" } };
  const person = (tester: boolean, mode: "semua" | "uji" = "semua") => ({ viewer: { tester }, settings: { mode, latihan } });
  it("the penguji while it lasts; nobody else learns of it until it is wiped", () => {
    expect([triesGame(person(true), "karaoke"), triesGame(person(false), "karaoke"), triesGame(person(true), "vote"), triesGame(person(true), "wahana")]).toEqual([true, false, false, false]);
    expect(triesGame(person(true, "uji"), "wahana")).toBe(true);
    expect([hiddenPractice(person(false), "karaoke"), hiddenPractice(person(false), "vote"), hiddenPractice(person(true), "vote"), hiddenPractice(person(false), "olympics")]).toEqual([true, true, false, false]);
    expect([practising(person(true).settings, "misi"), practising(person(true).settings, "karaoke")]).toEqual([false, true]);
  });

  it("opens also a game the panitia locked, and says until when", () => {
    const lock = gameLock("karaoke", { hours: session, now: at("10:00"), trial: false, press: { state: "kunci", at: iso("09:00") }, practice: { at: iso("10:00"), until: iso("19:30") } });
    expect(lock).toMatchObject({ choice: "kunci", open: true, guide: false, trial: true });
    expect(lockText(lock, new Date(at("10:00")))).toBe("Latihan: hanya penguji dan Panitia WAM yang bisa masuk. Selesai sendiri 19.30.");
  });
});

describe("the app's news of a game", () => {
  it("is told apart by where it leads", () => {
    const links = [mainWamPath.game("vote"), mainWamPath.gameRecap("guess-the-spot"), mainWamPath.gameResults("bingo", 2), mainWamPath.gameControl("gts"), mainWamPath.quiz("abc"), "/wam/game/karaoke", "/wam/acara/kuis/1"];
    expect(links.map(gameOfLink)).toEqual(["vote", "guess-the-spot", "night-bingo", "guess-the-spot", "kuis", "karaoke", "kuis"]);
    expect([mainWamPath.home, mainWamPath.missions, mainWamPath.locksManage, mainWamPath.gameRecap("olympics"), ""].map(gameOfLink)).toEqual([null, null, null, null, null]);
  });
  it("carries the word once", () => {
    expect([practiceTitle("Vote sudah dibuka"), practiceTitle("Latihan Vote dimulai")]).toEqual(["Latihan: Vote sudah dibuka", "Latihan Vote dimulai"]);
  });
});

it("the database knows the same games, and wipes only tables that hold what people did in them", () => {
  const sql = readFileSync("supabase/migrations/wam-2026/202612300030_main_wam_latihan.sql", "utf8");
  expect(LOCK_GAMES.filter(game => !(PRACTICE_GAMES as readonly string[]).includes(game))).toEqual(["misi"]);
  expect([.../check \(game in \(([^)]+)\)/.exec(sql)![1].matchAll(/'([\w-]+)'/g)].map(match => match[1]).sort()).toEqual([...PRACTICE_GAMES].sort());
  const targets = [...sql.matchAll(/^ {4}\('([\w-]+)', \d+, '(\w+)', '((?:[^']|'')*)', '\w+', (true|false)\)/gm)];
  expect(new Set(targets.map(target => target[1]))).toEqual(new Set(PRACTICE_GAMES));
  for (const [, game, table, cond] of targets) {
    expect(["mw_gts_attempts", "mw_karaoke_votes", "mw_bingo_submissions", "mw_free_photos", "mw_wahana_submissions", "mw_wahana_slots", "mw_vote_ballots", "mw_quiz_answers", "mw_quiz_players", "mw_game_openings", "pw_settings"]).toContain(table);
    // What several games share is always narrowed.
    if (["mw_free_photos", "mw_game_openings", "pw_settings"].includes(table)) expect(cond, `${game} ${table}`).not.toBe("true");
  }
});
