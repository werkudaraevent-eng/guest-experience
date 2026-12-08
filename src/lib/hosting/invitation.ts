import type { FoodAnswer, Minisite, Rsvp } from "./visit";

/** Everything a guest's own page may show: the visit's public face and this guest's own answers (never the other guests, a phone number or notes). */
export type Invitation = {
  guest: string; people?: number; mode: "orang" | "perusahaan";
  title: string; date: string; time: string; endTime: string; place: string; host: string;
  /** Only the full invitation (`lengkap`) asks for food; the others are shown the programme without a form. */
  minisite: Minisite;
  rsvp?: Rsvp; food?: FoodAnswer;
};
