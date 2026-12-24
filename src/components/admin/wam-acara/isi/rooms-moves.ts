import { fold } from "@/lib/main-wam/admin/tsv";
import type { StayBoard, StayCard, StayRoom } from "@/lib/server/pra-wam/stay";

/*
 * What the Kamar page offers before it asks the server (which checks every rule again): the rooms
 * one person can move to, the people they can swap with, and the board right after a move, so the
 * page changes at once while the server's own view loads.
 */

export const roomGender = (room: StayRoom) => room.people.find(person => person.gender)?.gender ?? null;
export const freeBeds = (room: StayRoom) => Math.max(0, room.capacity - room.people.length);

const words = (query: string) => fold(query).split(" ").filter(Boolean);
const hits = (query: string, text: string) => words(query).every(word => fold(text).includes(word));

/** The room a person sleeps in now, or null while waiting. */
export const roomOf = (board: StayBoard, personId: string) => board.rooms.find(room => room.people.some(person => person.id === personId)) ?? null;

/** Another "untuk pembagian kamar" answer among `others` than the person's, or null. */
const clashWith = (person: StayCard, others: readonly StayCard[]) => {
  if (!person.gender) return null;
  return others.find(other => other.gender && other.gender !== person.gender)?.gender ?? null;
};

export type MoveTarget = { room: StayRoom; ok: boolean; note: string };

/**
 * Every other room for a person, the ones that fit first: a free bed, and nobody with the other
 * answer. `query` matches the room's number, kind or the names in it.
 */
export function moveTargets(board: StayBoard, person: StayCard, query = ""): MoveTarget[] {
  const current = roomOf(board, person.id);
  const list = board.rooms.filter(room => room.id !== current?.id)
    .filter(room => hits(query, `${room.name} ${room.kind} ${room.people.map(item => item.name).join(" ")}`))
    .map(room => {
      const clash = clashWith(person, room.people);
      const free = freeBeds(room);
      if (!free) return { room, ok: false, note: "Penuh" };
      if (clash) return { room, ok: false, note: `Kamar ${clash.toLowerCase()}` };
      return { room, ok: true, note: `Sisa ${free} kasur` };
    });
  return [...list.filter(item => item.ok), ...list.filter(item => !item.ok)];
}

export type SwapTarget = { person: StayCard; room: StayRoom | null; ok: boolean; note: string };

/**
 * Everyone a person can trade beds with: people in other rooms, and (when the person has a room)
 * those still waiting. Refused pairs stay in the list with the reason.
 */
export function swapTargets(board: StayBoard, person: StayCard, query = ""): SwapTarget[] {
  const mine = roomOf(board, person.id);
  const placed = board.rooms.filter(room => room.id !== mine?.id).flatMap(room => room.people.map(other => ({ other, room: room as StayRoom | null })));
  const waiting = mine ? board.waiting.filter(other => other.id !== person.id).map(other => ({ other, room: null as StayRoom | null })) : [];
  const list = [...placed, ...waiting]
    .filter(({ other, room }) => hits(query, `${other.name} ${other.department} ${room?.name ?? ""}`))
    .map(({ other, room }): SwapTarget => {
      const into = room ? clashWith(person, room.people.filter(item => item.id !== other.id)) : null;
      const back = mine ? clashWith(other, mine.people.filter(item => item.id !== person.id)) : null;
      const where = room ? `Kamar ${room.name}` : "Menunggu kamar";
      if (into) return { person: other, room, ok: false, note: `${where} · kamar ${into.toLowerCase()}` };
      if (back && mine) return { person: other, room, ok: false, note: `${where} · tidak bisa ke Kamar ${mine.name} (${back.toLowerCase()})` };
      return { person: other, room, ok: true, note: where };
    });
  return [...list.filter(item => item.ok), ...list.filter(item => !item.ok)];
}

const byName = (a: StayCard, b: StayCard) => a.name.localeCompare(b.name, "id");

/** The board after one person moves to a room (null: back to waiting). Notes stay until the server's view arrives. */
export function applyMove(board: StayBoard, personId: string, roomId: string | null): StayBoard {
  const person = board.waiting.find(item => item.id === personId) ?? roomOf(board, personId)?.people.find(item => item.id === personId);
  if (!person) return board;
  const rooms = board.rooms.map(room => {
    const without = room.people.filter(item => item.id !== personId);
    const people = room.id === roomId ? [...without, person].sort(byName) : without;
    return people.length === room.people.length && room.id !== roomId ? room : { ...room, people, reviewed: false };
  });
  const waiting = board.waiting.filter(item => item.id !== personId);
  return { ...board, rooms, waiting: roomId || !person.gender ? waiting : [...waiting, person].sort(byName) };
}

/** The board after two people trade beds (one of them may be waiting). */
export function applySwap(board: StayBoard, personId: string, otherId: string): StayBoard {
  const mine = roomOf(board, personId);
  const theirs = roomOf(board, otherId);
  return applyMove(applyMove(applyMove(board, personId, null), otherId, mine?.id ?? null), personId, theirs?.id ?? null);
}
