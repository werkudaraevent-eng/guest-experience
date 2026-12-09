import type { AccessNeed, Dietary } from "@/lib/types";
import type { Minisite } from "./visit";

/**
 * What a guest's own page (/k/<token>) is made from (8 Dec 2026): the visit's public face and this
 * guest's own answer. Never the other guests, a phone number, the owner's notes or the history.
 */
export type HostingAnswer = {
  attendance: "yes" | "no"; organization: string; partySize: number; companions: string[];
  dietary: Dietary[]; allergy: string; other: string; access: AccessNeed[]; accessOther: string; at: string;
};
export type Invitation = {
  token: string; guestId: string; guest: string; people?: number; mode: "orang" | "perusahaan";
  title: string; date: string; time: string; endTime: string; place: string; host: string; company: string;
  minisite: Minisite;
  answer: HostingAnswer | null;
};
