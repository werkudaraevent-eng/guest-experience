import "server-only";
import {
  BINGO_DEFAULTS,
  GTS_LEVEL_DEFAULTS,
  KARAOKE_DEFAULTS,
  levelLabel,
  type BingoCategory,
  type GameAction,
  type GameAdminData,
  type GameStatus,
  type RideTier,
} from "@/lib/main-wam/admin/game-data";
import type { GtsSpotCategory } from "@/lib/main-wam/admin/sample-admin-v2";
import { photoExtension, photoMime, sniffPhoto } from "@/lib/image-signature";
import { ServiceError } from "../../config";
import { isR2Configured, presignDownload, putObject, removeObjects } from "../../r2";
import { mwMissing, mwWaiting, type DbError } from "../errors";
import { readNewColumns, withNewColumns } from "../kolom-baru";
import { allMissions } from "../misi/read";
import { gtsGameName, gtsSessionOpen } from "@/lib/main-wam/gts";
import { CLUE_COUNT, cluesIn, type Closing, type StoredClue } from "@/lib/main-wam/gts-clue";
import { plainName } from "@/lib/main-wam/gts-nama";
import { groupShares } from "@/lib/main-wam/misi/missions";
import { inOrder, KARAOKE_CRITERIA, KARAOKE_EQUAL_MIGRATION, karaokeBodWeight, parseKaraokeCriteria, turnsOf } from "@/lib/main-wam/karaoke";
import { effectiveStatus } from "@/lib/main-wam/vote";
import { karaokeRowOf, readKaraokeState, splitKaraokePairs } from "../karaoke";
import { noteGtsOpened, openDueGames, openingNow } from "../gts";
import { layarLinks, replaceLayarLinks } from "../layar";
import { controlVote, readBallots, readOptions, readSessions, saveVote, VOTE_SETTINGS_MIGRATION } from "../vote";
import { adminFail, db } from "./common";

/*
 * Admin WAM 2026 → Game dan WLM, from the game tables of migrations 202612190003 and 0005. Every
 * change is one item (a spot, a slot, a ride, a Bingo square, a karaoke performance, a vote) and every
 * answer is the whole page again, so the page never keeps an id or a value the database refused.
 */

type Row = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/** Read errors stop the page: an empty list must mean "nothing yet", never "could not read". */
function rows(result: { data: unknown; error: DbError | null }): Row[] {
  if (result.error) adminFail(result.error);
  return (result.data ?? []) as Row[];
}
function check(result: { error: DbError | null }, refusals?: Parameters<typeof adminFail>[1]): void {
  if (result.error) adminFail(result.error, refusals);
}

/** An image key as an address the page can show: a short-lived signed one for stored photos. */
async function imageUrl(key: unknown): Promise<string | null> {
  const value = str(key);
  if (!value) return null;
  if (value.startsWith("/") || /^https:\/\//.test(value)) return value;
  if (!isR2Configured()) return null;
  try { return await presignDownload(value, { seconds: 3600 }); } catch { return null; }
}

const WIB = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
const clock = (iso: unknown) => (str(iso) ? WIB.format(new Date(str(iso))).replace(":", ".") : "");
function windowOf(opens: unknown, closes: unknown): string {
  const from = clock(opens);
  const to = clock(closes);
  if (from && to) return `${from} sampai ${to}`;
  return from ? `Mulai ${from}` : "";
}

export async function loadGameAdmin(): Promise<GameAdminData> {
  const client = db();
  await openDueGames().catch(() => undefined);
  const [spotsR, sessionsR, slotsR, bankR, ridesR, bingoR, bingoSetR, groupsR, turnsR, karaokeR, votesR, membersR, pointsR] = await Promise.all([
    readNewColumns(columns => client.from("mw_gts_spots").select(columns).order("name").limit(500), "id,name,category,image_key,distractors,active", "clues"),
    readNewColumns(columns => client.from("mw_gts_sessions").select(columns).order("sort").limit(50), "id,title,sort,status,opens_at,closes_at", "auto_open_at,play_note"),
    client.from("mw_gts_slots").select("session_id,level,spot_id,grid_size,target_sec,points_fast,points_slow,guess_bonus").limit(500),
    client.from("mw_gts_bank").select("session_id,spot_id,hard").order("created_at").limit(1000),
    readNewColumns(columns => client.from("mw_wahana_rides").select(columns).order("sort").limit(200), "id,name,tier,points,height_req,photo_rule,slots_per_group,active,is_reserve,sort,image_key", "about"),
    readNewColumns(columns => client.from("mw_bingo_cells").select(columns).order("row_idx").order("col_idx"), "id,row_idx,col_idx,category,title,description,points", "place_name,about,image_key"),
    client.from("mw_bingo_settings").select("ai_auto_pass_pct,ai_review_pct,max_retries").eq("id", 1).maybeSingle(),
    client.from("mw_groups").select("id,number,name").order("number").limit(200),
    client.from("mw_karaoke_battles").select("id,sort,group_a_id,group_b_id,scheduled_time,status").order("sort").limit(200),
    readKaraokeState("include_standings,bod_weight_pct"),
    readSessions(),
    client.from("mw_group_members").select("employee_id,group_id").limit(2000),
    client.from("mw_point_entries").select("employee_id,points,mission_id").limit(50_000),
  ]);
  // Misi kelompok points belong to the kelompok; WLM gets each member's even share (below).
  const sharedMissions = new Set((await allMissions()).data.filter(mission => mission.scope === "kelompok").map(mission => mission.id));

  const groups = rows(groupsR).map(row => ({ id: str(row.id), number: num(row.number), name: str(row.name) }));
  const groupName = new Map(groups.map(group => [group.id, group.name]));

  const spots = await Promise.all(rows(spotsR).map(async row => ({
    id: str(row.id),
    name: str(row.name),
    category: (str(row.category) || "lokasi") as GtsSpotCategory,
    imageUrl: await imageUrl(row.image_key),
    distractors: Array.isArray(row.distractors) ? (row.distractors as unknown[]).map(str) : [],
    clues: await Promise.all(cluesIn(row.clues).map(async clue => ({ text: clue.text, imageUrl: await imageUrl(clue.key) }))),
    active: row.active !== false,
  })));

  const slots = rows(slotsR);
  // The bank is new (migration 202612280050): the page works without it.
  const bank = !(bankR.error && mwMissing(bankR.error as DbError));
  const extras = bank ? rows(bankR) : [];
  const colleagues = new Set(spots.filter(spot => spot.category === "teman").map(spot => spot.id));
  const gtsSessions = rows(sessionsR).map(row => {
    const sessionId = str(row.id);
    const own = new Map(slots.filter(slot => slot.session_id === sessionId).map(slot => [num(slot.level), slot]));
    return {
      id: sessionId,
      title: gtsGameName(str(row.title), [...own.values()].some(slot => colleagues.has(str(slot.spot_id)))),
      status: (str(row.status) || "belum") as GameStatus,
      window: windowOf(row.opens_at, row.closes_at),
      note: str(row.play_note),
      autoOpenAt: str(row.auto_open_at) || null,
      extras: extras.filter(item => item.session_id === sessionId && ![...own.values()].some(slot => slot.spot_id === item.spot_id)).map(item => ({ spotId: str(item.spot_id), hard: item.hard === true })),
      levels: GTS_LEVEL_DEFAULTS.map(base => {
        const slot = own.get(base.level);
        return {
          level: base.level,
          label: levelLabel(base.level),
          grid: slot ? num(slot.grid_size, base.grid) : base.grid,
          targetSec: slot ? num(slot.target_sec, base.targetSec) : base.targetSec,
          pointsFast: slot ? num(slot.points_fast, base.pointsFast) : base.pointsFast,
          pointsSlow: slot ? num(slot.points_slow, base.pointsSlow) : base.pointsSlow,
          guessBonus: slot ? num(slot.guess_bonus, base.guessBonus) : base.guessBonus,
          spotId: slot && str(slot.spot_id) ? str(slot.spot_id) : null,
        };
      }),
    };
  });

  const rides = await Promise.all(rows(ridesR).map(async row => ({
    id: str(row.id),
    name: str(row.name),
    tier: (str(row.tier) || "Seru") as RideTier,
    points: num(row.points),
    heightReq: str(row.height_req),
    photoRule: str(row.photo_rule),
    slotsPerGroup: num(row.slots_per_group, 3),
    active: row.active !== false,
    reserve: row.is_reserve === true,
    imageUrl: await imageUrl(row.image_key),
    about: str(row.about),
  })));

  const bingo = await Promise.all(rows(bingoR).map(async row => ({
    id: str(row.id),
    row: num(row.row_idx),
    col: num(row.col_idx),
    category: str(row.category) as BingoCategory,
    title: str(row.title),
    description: str(row.description),
    points: num(row.points),
    placeName: str(row.place_name),
    about: str(row.about),
    imageUrl: await imageUrl(row.image_key),
  })));
  if (bingoSetR.error) adminFail(bingoSetR.error);
  const bingoSet = bingoSetR.data as Row | null;
  const bingoSettings = bingoSet
    ? { aiPass: num(bingoSet.ai_auto_pass_pct, BINGO_DEFAULTS.aiPass), aiReview: num(bingoSet.ai_review_pct, BINGO_DEFAULTS.aiReview), maxRetries: num(bingoSet.max_retries, BINGO_DEFAULTS.maxRetries) }
    : BINGO_DEFAULTS;

  const turns = inOrder(turnsOf(rows(turnsR).map(karaokeRowOf))).map(({ id, time, groupId, status }) => ({ id, time, groupId, status }));
  if (karaokeR.error) adminFail(karaokeR.error);
  const karaokeRow = karaokeR.data;
  const karaoke = karaokeRow
    ? { includeStandings: karaokeRow.include_standings !== false, bodWeight: karaokeBodWeight(karaokeRow.bod_weight_pct), criteria: parseKaraokeCriteria(karaokeRow.criteria) }
    : KARAOKE_DEFAULTS;

  if (votesR.error) adminFail(votesR.error);
  const voteIds = votesR.sessions.map(session => session.id);
  const [options, ballots] = await Promise.all([readOptions(voteIds), readBallots(voteIds)]);
  const now = new Date();
  const votes = votesR.sessions.map(session => ({
    id: session.id,
    title: session.title,
    description: session.description,
    durationMin: session.durationMin,
    status: voteStatus(effectiveStatus(session, now)),
    options: options.filter(option => option.sessionId === session.id).map(({ id, label }) => ({ id, label })),
    voters: new Set(ballots.filter(ballot => ballot.sessionId === session.id).map(ballot => ballot.voterId)).size,
    settings: session.settings,
  }));

  const members = rows(membersR);
  const personal = new Map<string, number>();
  for (const entry of rows(pointsR)) if (!sharedMissions.has(str(entry.mission_id))) personal.set(str(entry.employee_id), (personal.get(str(entry.employee_id)) ?? 0) + num(entry.points));
  // Misi kelompok points reach WLM as each member's even share of the kelompok's sum.
  const shares = groupShares(
    rows(pointsR).map(entry => ({ employeeId: str(entry.employee_id), points: num(entry.points), missionId: str(entry.mission_id) || null })),
    sharedMissions,
    members.map(member => ({ employeeId: str(member.employee_id), groupId: str(member.group_id) })),
  );
  for (const [id, share] of shares) personal.set(id, (personal.get(id) ?? 0) + share);
  const ids = members.map(member => str(member.employee_id));
  const names = new Map<string, string>();
  if (ids.length) {
    const people = rows(await client.from("employees").select("id,full_name").in("id", ids));
    for (const person of people) names.set(str(person.id), str(person.full_name));
  }
  const wlm = members
    .map(member => ({
      employeeId: str(member.employee_id),
      name: names.get(str(member.employee_id)) ?? "-",
      group: groupName.get(str(member.group_id)) ?? "-",
      personal: personal.get(str(member.employee_id)) ?? 0,
    }))
    .sort((a, b) => b.personal - a.personal || a.name.localeCompare(b.name, "id"));

  return { spots, gtsSessions, bank, rides, bingo, bingoSettings, groups, turns, karaoke, votes, flexible: votesR.flexible, totalVoters: members.length, wlm, layar: await layarLinks() };
}

const IN_USE = "Masih dipakai di bagian lain (jawaban atau setoran peserta), jadi tidak bisa dihapus. Nonaktifkan saja.";

async function nextSort(table: "mw_gts_sessions" | "mw_wahana_rides" | "mw_karaoke_battles"): Promise<number> {
  const last = rows(await db().from(table).select("sort").order("sort", { ascending: false }).limit(1));
  return num(last[0]?.sort) + 1;
}

/** One change from the page; the answer is the whole page again. */
export async function saveGameAction(input: GameAction): Promise<GameAdminData> {
  const client = db();
  /** The game in the train this opens, which everyone is told about. */
  let opened: { id: string; closing: Closing } | null = null;
  switch (input.action) {
    case "layar_ganti": {
      const layar = await replaceLayarLinks();
      return { ...(await loadGameAdmin()), layar };
    }
    case "spot_save": {
      const person = input.category === "teman";
      if (person && !plainName(input.name)) throw new ServiceError(422, "Isi nama orangnya.");
      const values: Row = { name: input.name, category: input.category, distractors: person ? [] : input.distractors.filter(Boolean), active: input.active };
      if (person && input.clues) {
        const saved = input.id ? await savedClues(input.id) : [];
        values.clues = toColumn(Array.from({ length: CLUE_COUNT }, (_, index) => ({ text: input.clues![index] ?? "", key: saved[index]?.key ?? null })));
      }
      if (input.id) {
        const result = await client.from("mw_gts_spots").update(values).eq("id", input.id).select("id");
        check(result);
        if (!result.data?.length) throw new ServiceError(404, "Spot tidak ditemukan. Muat ulang halaman.");
      } else check(await client.from("mw_gts_spots").insert(values));
      break;
    }
    case "spot_delete": {
      const found = rows(await readNewColumns(columns => client.from("mw_gts_spots").select(columns).eq("id", input.id), "image_key", "clues"));
      check(await client.from("mw_gts_spots").delete().eq("id", input.id), { inUse: IN_USE });
      await removeStored([found[0]?.image_key, ...cluesIn(found[0]?.clues).map(clue => clue.key)]);
      break;
    }
    case "clue_photo_remove":
      await saveCluePhoto(input.id, input.clue, null);
      break;
    case "gts_session_add": {
      const created = await client.from("mw_gts_sessions").insert({ title: input.title, sort: await nextSort("mw_gts_sessions") }).select("id").single();
      check(created);
      const sessionId = str((created.data as Row).id);
      check(await client.from("mw_gts_slots").insert(GTS_LEVEL_DEFAULTS.map(base => ({
        session_id: sessionId, level: base.level, grid_size: base.grid, target_sec: base.targetSec,
        points_fast: base.pointsFast, points_slow: base.pointsSlow, guess_bonus: base.guessBonus,
      }))));
      break;
    }
    case "gts_session_rename":
      check(await client.from("mw_gts_sessions").update({ title: input.title }).eq("id", input.id));
      break;
    case "gts_session_status": {
      const now = new Date();
      let values: Row = { status: input.status };
      if (input.status === "dibuka") {
        const before = await readNewColumns(columns => client.from("mw_gts_sessions").select(columns).eq("id", input.id).maybeSingle(), "status,opens_at,closes_at", "auto_open_at");
        if (before.error) adminFail(before.error as DbError);
        const row = before.data as Row | null;
        const opening = await openingNow(now, before.fresh);
        values = opening.values;
        if (row && !gtsSessionOpen({ status: str(row.status), opensAt: str(row.opens_at) || null, closesAt: str(row.closes_at) || null }, now)) opened = { id: input.id, closing: opening.closing };
      }
      if (input.status === "selesai") values.closes_at = now.toISOString();
      if (input.status === "belum") { values.opens_at = null; values.closes_at = null; }
      check(await client.from("mw_gts_sessions").update(values).eq("id", input.id));
      break;
    }
    case "gts_session_play": {
      const values: Row = { play_note: input.note, auto_open_at: input.autoOpenAt };
      if (input.autoOpenAt) {
        const before = await client.from("mw_gts_sessions").select("status,opens_at,closes_at").eq("id", input.id).maybeSingle();
        if (before.error) adminFail(before.error as DbError);
        const row = before.data as Row | null;
        if (row && gtsSessionOpen({ status: str(row.status), opensAt: str(row.opens_at) || null, closesAt: str(row.closes_at) || null }, new Date())) {
          throw new ServiceError(409, "Game sedang dibuka. Tutup dulu, lalu atur jam buka otomatisnya.");
        }
        // Only a game that is "belum" opens by itself: one that was tried before waits again.
        if (row && str(row.status) !== "belum") Object.assign(values, { status: "belum", opens_at: null, closes_at: null });
      }
      check(await client.from("mw_gts_sessions").update(values).eq("id", input.id));
      break;
    }
    case "gts_session_delete":
      check(await client.from("mw_gts_sessions").delete().eq("id", input.id), { inUse: IN_USE });
      break;
    case "gts_slot_save": {
      const base = GTS_LEVEL_DEFAULTS[input.level - 1];
      check(await client.from("mw_gts_slots").upsert({
        session_id: input.sessionId, level: input.level, spot_id: input.spotId, grid_size: input.grid, target_sec: input.targetSec,
        points_fast: base.pointsFast, points_slow: base.pointsSlow, guess_bonus: base.guessBonus,
      }, { onConflict: "session_id,level" }));
      break;
    }
    case "gts_bank_save":
      check(await client.from("mw_gts_bank").upsert({ session_id: input.sessionId, spot_id: input.spotId, hard: input.hard }, { onConflict: "session_id,spot_id" }));
      break;
    case "gts_bank_remove":
      check(await client.from("mw_gts_bank").delete().eq("session_id", input.sessionId).eq("spot_id", input.spotId));
      break;
    case "ride_save": {
      const values = {
        name: input.name, tier: input.tier, points: input.points, height_req: input.heightReq || null, photo_rule: input.photoRule || null,
        slots_per_group: input.slotsPerGroup, active: input.active, is_reserve: input.reserve,
      };
      if (input.id) {
        const rideId = input.id;
        const result = await withNewColumns({ about: input.about || null }, added => client.from("mw_wahana_rides").update({ ...values, ...added }).eq("id", rideId).select("id"));
        check(result);
        if (!result.data?.length) throw new ServiceError(404, "Wahana tidak ditemukan. Muat ulang halaman.");
      } else {
        const sort = await nextSort("mw_wahana_rides");
        check(await withNewColumns({ about: input.about || null }, added => client.from("mw_wahana_rides").insert({ ...values, ...added, sort })));
      }
      break;
    }
    case "ride_active":
      check(await client.from("mw_wahana_rides").update({ active: input.active }).eq("id", input.id));
      break;
    case "ride_delete": {
      const found = rows(await client.from("mw_wahana_rides").select("image_key").eq("id", input.id));
      check(await client.from("mw_wahana_rides").delete().eq("id", input.id), { inUse: IN_USE });
      await removeStored([found[0]?.image_key]);
      break;
    }
    case "bingo_cell_save":
      check(await withNewColumns({ place_name: input.placeName || null, about: input.about || null }, added => client.from("mw_bingo_cells").upsert({
        row_idx: input.row, col_idx: input.col, category: input.category, title: input.title,
        description: input.description || null, points: input.points, ...added,
      }, { onConflict: "row_idx,col_idx" })));
      break;
    case "bingo_cell_clear": {
      const cleared = await client.from("mw_bingo_cells").select("*").eq("row_idx", input.row).eq("col_idx", input.col);
      check(await client.from("mw_bingo_cells").delete().eq("row_idx", input.row).eq("col_idx", input.col), { inUse: IN_USE });
      await removeStored([(cleared.data as Row[] | null)?.[0]?.image_key]);
      break;
    }
    case "bingo_settings":
      check(await client.from("mw_bingo_settings").upsert({ id: 1, ai_auto_pass_pct: input.aiPass, ai_review_pct: input.aiReview, max_retries: input.maxRetries }, { onConflict: "id" }));
      break;
    case "karaoke_save": {
      const split = await splitKaraokePairs();
      const values = { scheduled_time: input.time.replace(":", "."), group_a_id: input.groupId, group_b_id: null, status: input.status };
      if (input.id) check(await client.from("mw_karaoke_battles").update(values).eq("id", split.get(input.id) ?? input.id));
      else check(await client.from("mw_karaoke_battles").insert({ ...values, sort: await nextSort("mw_karaoke_battles") }));
      break;
    }
    case "karaoke_delete": {
      const split = await splitKaraokePairs();
      check(await client.from("mw_karaoke_battles").delete().eq("id", split.get(input.id) ?? input.id), { inUse: IN_USE });
      break;
    }
    case "karaoke_state":
      await saveKaraokeState(input);
      break;
    case "vote_save":
      await saveVoteWithStatus(input);
      break;
    case "vote_delete":
      check(await client.from("mw_vote_sessions").delete().eq("id", input.id));
      break;
  }
  const page = await loadGameAdmin();
  const told = opened as { id: string; closing: Closing } | null;
  const game = told && page.gtsSessions.find(session => session.id === told.id);
  if (told && game) await noteGtsOpened(told.id, game.title, told.closing, new Date());
  return page;
}

const voteStatus = (status: "menunggu" | "dibuka" | "selesai"): GameStatus => (status === "menunggu" ? "belum" : status);

/** Karaoke's settings. Once a performance was judged the criteria keep their number (a vote holds only those); names and shares may change. */
async function saveKaraokeState(input: Extract<GameAction, { action: "karaoke_state" }>): Promise<void> {
  const client = db();
  const values: Row = { id: 1, include_standings: input.includeStandings, bod_weight_pct: input.bodWeight, updated_at: new Date().toISOString() };
  const before = await readKaraokeState("id");
  if (before.error) adminFail(before.error);
  const saved = parseKaraokeCriteria(before.data?.criteria);
  if (before.fresh) {
    const used = (list: { id: string }[]) => list.map(item => item.id).sort().join();
    if (used(saved.list) !== used(input.criteria.list) && rows(await client.from("mw_karaoke_votes").select("id").limit(1)).length) {
      throw new ServiceError(409, "Sudah ada nilai Karaoke, jadi kriteria tidak bisa ditambah atau dikurangi. Nama dan persennya masih bisa diubah.");
    }
    values.criteria = input.criteria;
  } else if (JSON.stringify(input.criteria) !== JSON.stringify(KARAOKE_CRITERIA)) throw mwWaiting(VOTE_SETTINGS_MIGRATION);
  const { error } = await client.from("mw_karaoke_state").upsert(values, { onConflict: "id" });
  // 23502: the column still refuses an empty share, so the migration for equal votes has not run.
  if (error?.code === "23502") throw mwWaiting(KARAOKE_EQUAL_MIGRATION);
  if (error) adminFail(error);
}

/** A vote as the panitia saves it, then its status. A status that stays touches no time; opening goes the panitia's way (one open at a time, its own countdown). */
async function saveVoteWithStatus({ status: wanted, ...input }: Extract<GameAction, { action: "vote_save" }>): Promise<void> {
  const client = db();
  const now = new Date();
  const { id: sessionId, status } = await saveVote(input, now, wanted === "dibuka");
  if (voteStatus(status) === wanted) return;
  if (wanted === "dibuka") await controlVote({ id: sessionId, action: "buka" }, now);
  else if (wanted === "selesai" && status === "dibuka") await controlVote({ id: sessionId, action: "tutup" }, now);
  else if (wanted === "selesai") check(await client.from("mw_vote_sessions").update({ status: "selesai", closes_at: now.toISOString() }).eq("id", sessionId));
  else check(await client.from("mw_vote_sessions").update({ status: "menunggu", opens_at: null, closes_at: null }).eq("id", sessionId));
}

async function removeStored(keys: unknown[]): Promise<void> {
  const stored = keys.map(str).filter(key => key.startsWith("main-wam/game/"));
  if (!stored.length || !isR2Configured()) return;
  try { await removeObjects(stored); } catch { /* the row is gone; a stray file is harmless */ }
}

const toColumn = (clues: readonly StoredClue[]) => clues.map(clue => ({ text: clue.text, image_key: clue.key }));
async function savedClues(id: string): Promise<StoredClue[]> {
  const found = rows(await db().from("mw_gts_spots").select("clues").eq("id", id));
  if (!found.length) throw new ServiceError(404, "Orangnya tidak ditemukan. Muat ulang halaman.");
  return cluesIn(found[0].clues);
}
/** Puts a photo on one clue, or takes it off; the old file goes. */
async function saveCluePhoto(id: string, clue: number, key: string | null): Promise<void> {
  const saved = await savedClues(id);
  const next = Array.from({ length: CLUE_COUNT }, (_, index) => (index === clue - 1 ? { text: saved[index]?.text ?? "", key } : saved[index] ?? { text: "", key: null }));
  check(await db().from("mw_gts_spots").update({ clues: toColumn(next) }).eq("id", id));
  await removeStored([saved[clue - 1]?.key]);
}

export const GAME_PHOTO_MAX_BYTES = 6 * 1024 * 1024;

const PHOTO_OF = {
  spot: { table: "mw_gts_spots", missing: "Spot tidak ditemukan. Muat ulang halaman." },
  ride: { table: "mw_wahana_rides", missing: "Wahana tidak ditemukan. Muat ulang halaman." },
  bingo: { table: "mw_bingo_cells", missing: "Kotak tidak ditemukan. Muat ulang halaman." },
} as const;

/** The photo of a spot, a ride, a BNS mission's place or a clue (JPG, PNG or WebP), stored privately; the old one is removed. `clue`: which of the five. */
export async function setGamePhoto(kind: keyof typeof PHOTO_OF | "clue", id: string, bytes: Uint8Array, clue = 1): Promise<GameAdminData> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi tim CoE.");
  if (!bytes.length || bytes.length > GAME_PHOTO_MAX_BYTES) throw new ServiceError(422, "Foto maksimal 6 MB.");
  const photo = sniffPhoto(bytes);
  if (photo === "heic") throw new ServiceError(422, "Foto HEIC belum bisa dipakai di sini. Simpan sebagai JPG lalu unggah lagi.");
  if (!photo) throw new ServiceError(422, "Berkas ini bukan foto JPG, PNG, atau WebP.");
  if (kind === "clue") {
    const key = `main-wam/game/clue/${id}-${clue}-${Date.now()}.${photoExtension[photo]}`;
    await putObject(key, bytes, photoMime[photo]);
    try { await saveCluePhoto(id, clue, key); } catch (cause) { await removeStored([key]); throw cause; }
    return loadGameAdmin();
  }
  const { table, missing } = PHOTO_OF[kind];
  const found = rows(await db().from(table).select("image_key").eq("id", id));
  if (!found.length) throw new ServiceError(404, missing);
  const key = `main-wam/game/${kind}/${id}-${Date.now()}.${photoExtension[photo]}`;
  await putObject(key, bytes, photoMime[photo]);
  const updated = await db().from(table).update({ image_key: key }).eq("id", id);
  if (updated.error) { await removeStored([key]); adminFail(updated.error); }
  await removeStored([found[0].image_key]);
  return loadGameAdmin();
}
