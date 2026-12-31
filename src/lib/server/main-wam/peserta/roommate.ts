import "server-only";
import { roommateAnswers, type RoommateView } from "@/lib/main-wam/peserta/roommate";
import { sampleRoommate } from "@/lib/main-wam/sample-roommate";
import { ROOMMATE_ONLY_KEYS, roommateHabits } from "@/lib/main-wam/sekamar";
import { cardSummary } from "@/lib/pra-wam/card-face";
import { choicesOf, colleagueOf } from "../../pra-wam/colleagues";
import { mbtiOf } from "../../pra-wam/invitation-seats";
import { currentForm } from "../../pra-wam/questionnaire";
import type { MainWamContext } from "../gate";
import { demoOn, demoPlaceFor } from "../demo";
import { mainWamPeople } from "../people";
import { viewerRoom } from "../viewer";

/*
 * A roommate's profile (Kamar, L01). Only someone in the SAME room as the viewer (HR's pairing, the room
 * Kamar already shows) can be opened, and only while they are active: anyone else is null (the route
 * answers 404, so nothing tells whether the person exists). What is shown is their MBTI type and colleagueOf's
 * profile: answers marked `rekan` (never panitia, HR, anonymous or secret answers) to the questions published
 * in lib/main-wam/teman.ts, plus the few stay answers the owner opened to roommates alone
 * (lib/main-wam/sekamar.ts), read here and nowhere else. Without a card or questionnaire: the person and MBTI alone with `filled: false`.
 */
export async function loadRoommate(context: MainWamContext, targetId: string): Promise<RoommateView | null> {
  const { viewer } = context;
  if (targetId === viewer.id) return null;
  const real = await viewerRoom(viewer.id);
  const room = real ?? ((await demoOn()) ? demoPlaceFor(viewer).room : null);
  const index = room?.people.filter(person => !person.me).findIndex(person => person.id === targetId) ?? -1;
  if (!room || index < 0) return null;
  // Mode demo with no real room: the made-up profile of the made-up roommate.
  if (!real) return sampleRoommate(room.people.filter(person => !person.me)[index], index);

  const view = await profileFor(targetId);
  return view?.filled ? { ...view, habits: await habitsOf(targetId) } : view;
}

/** Bed and wake time, sleep habits, AC and smoking; a failed read leaves the rest of the profile as it is. */
async function habitsOf(roommateId: string) {
  try {
    const form = await currentForm();
    return form ? roommateHabits(await choicesOf(form, roommateId, ROOMMATE_ONLY_KEYS)) : [];
  } catch { return []; }
}

/** Kartu tokoh: anyone with a card, oneself too (as colleagues see it); null for everyone else. */
export async function loadColleague(targetId: string): Promise<RoommateView | null> {
  const view = await profileFor(targetId);
  return view?.card ? view : null;
}

async function profileFor(targetId: string): Promise<RoommateView | null> {
  const people = await mainWamPeople();
  const known = people.get(targetId);
  if (!known?.active) return null;
  const person = { id: known.id, name: known.name, department: known.department, photo: known.photo ?? null };
  const mbti = await mbtiOf([targetId]).then(found => found.get(targetId) ?? null).catch(() => null);
  const empty: RoommateView = { person, mbti, card: null, answers: [], habits: [], filled: false };
  try {
    const form = await currentForm();
    const profile = form ? await colleagueOf(form, targetId) : null;
    if (!profile) return empty;
    return {
      person,
      mbti,
      card: cardSummary(profile.card),
      answers: roommateAnswers(profile.answers),
      habits: [],
      filled: true,
    };
  } catch { return empty; }
}
