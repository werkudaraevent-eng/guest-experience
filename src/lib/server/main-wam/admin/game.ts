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
import type { DbError } from "../errors";
import { allMissions } from "../misi/read";
import { groupShares } from "@/lib/main-wam/misi/missions";
import { inOrder, turnsOf } from "@/lib/main-wam/karaoke";
import { karaokeRowOf, splitKaraokePairs } from "../karaoke";
import { layarLinks, replaceLayarLinks } from "../layar";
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
  const [spotsR, sessionsR, slotsR, ridesR, bingoR, bingoSetR, groupsR, turnsR, karaokeR, votesR, optionsR, ballotsR, membersR, pointsR] = await Promise.all([
    client.from("mw_gts_spots").select("id,name,category,image_key,distractors,active").order("name").limit(500),
    client.from("mw_gts_sessions").select("id,title,sort,status,opens_at,closes_at").order("sort").limit(50),
    client.from("mw_gts_slots").select("session_id,level,spot_id,grid_size,target_sec,points_fast,points_slow,guess_bonus").limit(500),
    client.from("mw_wahana_rides").select("id,name,tier,points,height_req,photo_rule,slots_per_group,active,is_reserve,sort,image_key").order("sort").limit(200),
    client.from("mw_bingo_cells").select("id,row_idx,col_idx,category,title,description,points").order("row_idx").order("col_idx"),
    client.from("mw_bingo_settings").select("ai_auto_pass_pct,ai_review_pct,max_retries").eq("id", 1).maybeSingle(),
    client.from("mw_groups").select("id,number,name").order("number").limit(200),
    client.from("mw_karaoke_battles").select("id,sort,group_a_id,group_b_id,scheduled_time,status").order("sort").limit(200),
    client.from("mw_karaoke_state").select("include_standings,bod_weight_pct").eq("id", 1).maybeSingle(),
    client.from("mw_vote_sessions").select("id,title,duration_min,status,opens_at").order("opens_at", { ascending: true, nullsFirst: false }).limit(200),
    client.from("mw_vote_options").select("id,session_id,label,sort").order("sort").limit(2000),
    client.from("mw_vote_ballots").select("session_id,voter_id").limit(20_000),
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
    active: row.active !== false,
  })));

  const slots = rows(slotsR);
  const gtsSessions = rows(sessionsR).map(row => {
    const sessionId = str(row.id);
    const own = new Map(slots.filter(slot => slot.session_id === sessionId).map(slot => [num(slot.level), slot]));
    return {
      id: sessionId,
      title: str(row.title),
      status: (str(row.status) || "belum") as GameStatus,
      window: windowOf(row.opens_at, row.closes_at),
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
  })));

  const bingo = rows(bingoR).map(row => ({
    id: str(row.id),
    row: num(row.row_idx),
    col: num(row.col_idx),
    category: str(row.category) as BingoCategory,
    title: str(row.title),
    description: str(row.description),
    points: num(row.points),
  }));
  if (bingoSetR.error) adminFail(bingoSetR.error);
  const bingoSet = bingoSetR.data as Row | null;
  const bingoSettings = bingoSet
    ? { aiPass: num(bingoSet.ai_auto_pass_pct, BINGO_DEFAULTS.aiPass), aiReview: num(bingoSet.ai_review_pct, BINGO_DEFAULTS.aiReview), maxRetries: num(bingoSet.max_retries, BINGO_DEFAULTS.maxRetries) }
    : BINGO_DEFAULTS;

  const turns = inOrder(turnsOf(rows(turnsR).map(karaokeRowOf))).map(({ id, time, groupId, status }) => ({ id, time, groupId, status }));
  if (karaokeR.error) adminFail(karaokeR.error);
  const karaokeRow = karaokeR.data as Row | null;
  const karaoke = karaokeRow
    ? { includeStandings: karaokeRow.include_standings !== false, bodWeight: num(karaokeRow.bod_weight_pct, KARAOKE_DEFAULTS.bodWeight) }
    : KARAOKE_DEFAULTS;

  const options = rows(optionsR);
  const voters = new Map<string, Set<string>>();
  for (const ballot of rows(ballotsR)) {
    const set = voters.get(str(ballot.session_id)) ?? new Set<string>();
    set.add(str(ballot.voter_id));
    voters.set(str(ballot.session_id), set);
  }
  const votes = rows(votesR).map(row => ({
    id: str(row.id),
    title: str(row.title),
    durationMin: num(row.duration_min, 10),
    status: (str(row.status) === "menunggu" ? "belum" : str(row.status) || "belum") as GameStatus,
    options: options.filter(option => option.session_id === row.id).map(option => str(option.label)),
    voters: voters.get(str(row.id))?.size ?? 0,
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

  return { spots, gtsSessions, rides, bingo, bingoSettings, groups, turns, karaoke, votes, totalVoters: members.length, wlm, layar: await layarLinks() };
}

const IN_USE = "Masih dipakai di bagian lain (jawaban atau setoran peserta), jadi tidak bisa dihapus. Nonaktifkan saja.";

async function nextSort(table: "mw_gts_sessions" | "mw_wahana_rides" | "mw_karaoke_battles"): Promise<number> {
  const last = rows(await db().from(table).select("sort").order("sort", { ascending: false }).limit(1));
  return num(last[0]?.sort) + 1;
}

/** One change from the page; the answer is the whole page again. */
export async function saveGameAction(input: GameAction): Promise<GameAdminData> {
  const client = db();
  switch (input.action) {
    case "layar_ganti": {
      const layar = await replaceLayarLinks();
      return { ...(await loadGameAdmin()), layar };
    }
    case "spot_save": {
      const values = { name: input.name, category: input.category, distractors: input.distractors.filter(Boolean), active: input.active };
      if (input.id) {
        const result = await client.from("mw_gts_spots").update(values).eq("id", input.id).select("id");
        check(result);
        if (!result.data?.length) throw new ServiceError(404, "Spot tidak ditemukan. Muat ulang halaman.");
      } else check(await client.from("mw_gts_spots").insert(values));
      break;
    }
    case "spot_delete": {
      const found = rows(await client.from("mw_gts_spots").select("image_key").eq("id", input.id));
      check(await client.from("mw_gts_spots").delete().eq("id", input.id), { inUse: IN_USE });
      await removeStored([found[0]?.image_key]);
      break;
    }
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
    case "gts_session_status": {
      const now = new Date().toISOString();
      const values: Row = { status: input.status };
      if (input.status === "dibuka") values.opens_at = now;
      if (input.status === "selesai") values.closes_at = now;
      if (input.status === "belum") { values.opens_at = null; values.closes_at = null; }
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
    case "ride_save": {
      const values = {
        name: input.name, tier: input.tier, points: input.points, height_req: input.heightReq || null, photo_rule: input.photoRule || null,
        slots_per_group: input.slotsPerGroup, active: input.active, is_reserve: input.reserve,
      };
      if (input.id) {
        const result = await client.from("mw_wahana_rides").update(values).eq("id", input.id).select("id");
        check(result);
        if (!result.data?.length) throw new ServiceError(404, "Wahana tidak ditemukan. Muat ulang halaman.");
      } else check(await client.from("mw_wahana_rides").insert({ ...values, sort: await nextSort("mw_wahana_rides") }));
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
      check(await client.from("mw_bingo_cells").upsert({
        row_idx: input.row, col_idx: input.col, category: input.category, title: input.title,
        description: input.description || null, points: input.points,
      }, { onConflict: "row_idx,col_idx" }));
      break;
    case "bingo_cell_clear":
      check(await client.from("mw_bingo_cells").delete().eq("row_idx", input.row).eq("col_idx", input.col), { inUse: IN_USE });
      break;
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
      check(await client.from("mw_karaoke_state").upsert({ id: 1, include_standings: input.includeStandings, bod_weight_pct: input.bodWeight, updated_at: new Date().toISOString() }, { onConflict: "id" }));
      break;
    case "vote_save":
      await saveVote(input);
      break;
    case "vote_delete":
      check(await client.from("mw_vote_sessions").delete().eq("id", input.id));
      break;
  }
  return loadGameAdmin();
}

async function saveVote(input: Extract<GameAction, { action: "vote_save" }>): Promise<void> {
  const client = db();
  const values: Row = { title: input.title, duration_min: input.durationMin, status: input.status === "belum" ? "menunggu" : input.status };
  if (input.status === "dibuka") {
    const opens = new Date();
    values.opens_at = opens.toISOString();
    values.closes_at = new Date(opens.getTime() + input.durationMin * 60_000).toISOString();
  }
  let sessionId = input.id;
  if (sessionId) {
    const result = await client.from("mw_vote_sessions").update(values).eq("id", sessionId).select("id");
    check(result);
    if (!result.data?.length) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
  } else {
    const created = await client.from("mw_vote_sessions").insert(values).select("id").single();
    check(created);
    sessionId = str((created.data as Row).id);
  }
  // Options keep their id (and their ballots) when their label stays; only removed ones go.
  const existing = rows(await client.from("mw_vote_options").select("id,label").eq("session_id", sessionId));
  const byLabel = new Map(existing.map(option => [str(option.label).toLowerCase(), str(option.id)]));
  const keep = new Set<string>();
  for (const [index, label] of input.options.entries()) {
    const known = byLabel.get(label.toLowerCase());
    if (known) {
      keep.add(known);
      check(await client.from("mw_vote_options").update({ label, sort: index }).eq("id", known));
    } else check(await client.from("mw_vote_options").insert({ session_id: sessionId, label, sort: index }));
  }
  const gone = existing.map(option => str(option.id)).filter(optionId => !keep.has(optionId));
  if (gone.length) check(await client.from("mw_vote_options").delete().in("id", gone));
}

async function removeStored(keys: unknown[]): Promise<void> {
  const stored = keys.map(str).filter(key => key.startsWith("main-wam/game/"));
  if (!stored.length || !isR2Configured()) return;
  try { await removeObjects(stored); } catch { /* the row is gone; a stray file is harmless */ }
}

export const GAME_PHOTO_MAX_BYTES = 6 * 1024 * 1024;

/** A spot's or a ride's photo (JPG, PNG or WebP), stored privately; the old one is removed. */
export async function setGamePhoto(kind: "spot" | "ride", id: string, bytes: Uint8Array): Promise<GameAdminData> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi tim CoE.");
  if (!bytes.length || bytes.length > GAME_PHOTO_MAX_BYTES) throw new ServiceError(422, "Foto maksimal 6 MB.");
  const photo = sniffPhoto(bytes);
  if (photo === "heic") throw new ServiceError(422, "Foto HEIC belum bisa dipakai di sini. Simpan sebagai JPG lalu unggah lagi.");
  if (!photo) throw new ServiceError(422, "Berkas ini bukan foto JPG, PNG, atau WebP.");
  const table = kind === "spot" ? "mw_gts_spots" : "mw_wahana_rides";
  const found = rows(await db().from(table).select("image_key").eq("id", id));
  if (!found.length) throw new ServiceError(404, kind === "spot" ? "Spot tidak ditemukan. Muat ulang halaman." : "Wahana tidak ditemukan. Muat ulang halaman.");
  const key = `main-wam/game/${kind}/${id}-${Date.now()}.${photoExtension[photo]}`;
  await putObject(key, bytes, photoMime[photo]);
  const updated = await db().from(table).update({ image_key: key }).eq("id", id);
  if (updated.error) { await removeStored([key]); adminFail(updated.error); }
  await removeStored([found[0].image_key]);
  return loadGameAdmin();
}
