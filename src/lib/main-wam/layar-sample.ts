import { BINGO_SCHEDULE } from "./bingo";
import { KARAOKE_CRITERIA } from "./karaoke";
import type { BingoLayar, GtsLayar, KaraokeLayar, LayarGame, LayarPhoto, LayarView, VoteLayar, WahanaLayar } from "./layar";
import { SAMPLE_GROUPS_V2, SAMPLE_KARAOKE_TURNS, SAMPLE_VOTE_SESSIONS } from "./sample-v2";

/*
 * Sample views of the five big screens: Mode demo without saved data, and the previews. Invented numbers;
 * no photo, since a sample photo must never pass for a participant's.
 */

const TEAMS = SAMPLE_GROUPS_V2.map(group => ({ number: group.number, name: group.name, total: group.members.length }));
const teams = (done: number[]) => TEAMS.map((team, i) => ({ ...team, done: done[i] ?? 0 }));
const later = (now: Date, seconds: number) => new Date(now.getTime() + seconds * 1000).toISOString();
const side = (name: string) => ({ number: TEAMS.find(team => team.name === name)?.number ?? null, name });

export function sampleGtsLayar(now: Date): GtsLayar {
  return { game: "guess-the-spot", now: now.toISOString(), sample: true, phase: "jalan", title: "Sesi 1 · Berangkat", closesAt: later(now, 2_532), teams: teams([8, 7, 6, 9, 5, 8]), levelsDone: 134, levelsTotal: 300 };
}
export function sampleKaraokeLayar(now: Date): KaraokeLayar {
  return {
    game: "karaoke", now: now.toISOString(), sample: true, mode: "vote", teams: TEAMS.map(({ number, name }) => ({ number, name })),
    turns: SAMPLE_KARAOKE_TURNS.map((t, i) => ({ id: t.id, order: i + 1, time: t.time, status: t.status, team: side(t.group) })),
    activeId: SAMPLE_KARAOKE_TURNS[2].id, voting: true, counts: { audience: 31, audienceTotal: 50, bod: 1, bodTotal: 2 }, criteria: KARAOKE_CRITERIA.list.map(item => item.label),
  };
}
export function sampleBingoLayar(now: Date, photos: LayarPhoto[] = []): BingoLayar {
  return { game: "night-bingo", now: now.toISOString(), sample: true, phase: "jalan", startsAt: BINGO_SCHEDULE.start, endsAt: later(now, 2_880), venue: BINGO_SCHEDULE.venue, done: 42, total: 96, waiting: 5, photos };
}
export function sampleWahanaLayar(now: Date, photos: LayarPhoto[] = []): WahanaLayar {
  return {
    game: "wahana", now: now.toISOString(), sample: true, done: 23, waiting: 4, rides: 12, photos,
    riding: [{ id: "r1", name: "Himalaya Coaster", people: 5 }, { id: "r2", name: "Pendulum 360", people: 4 }, { id: "r3", name: "Volcano Coaster", people: 2 }, { id: "r4", name: "Bumper Car", people: 1 }],
  };
}
export function sampleVoteLayar(now: Date): VoteLayar {
  const [session] = SAMPLE_VOTE_SESSIONS;
  return {
    game: "vote", now: now.toISOString(), sample: true, stage: "buka", title: session.title, description: session.description, session: { index: 1, total: SAMPLE_VOTE_SESSIONS.length },
    options: session.options.map((name, i) => ({ id: name, name, group: i + 1 })), voters: 41, total: 60, teams: teams([8, 7, 6, 7, 5, 8]), bod: { done: 2, total: 3 }, closesAt: later(now, 252), winners: [],
    turns: false, activeId: null, criteria: [], judges: "semua",
  };
}

export function sampleLayar(game: LayarGame, now: Date): LayarView {
  switch (game) {
    case "guess-the-spot": return sampleGtsLayar(now);
    case "karaoke": return sampleKaraokeLayar(now);
    case "night-bingo": return sampleBingoLayar(now);
    case "wahana": return sampleWahanaLayar(now);
    case "vote": return sampleVoteLayar(now);
  }
}
