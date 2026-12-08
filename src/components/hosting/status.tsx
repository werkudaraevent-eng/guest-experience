import { Circle, Eye, Send, UserCheck } from "lucide-react";
import { GUEST_WORD, type GuestState } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/*
 * Where a guest is, in one colour system used everywhere in Hosting (8 Dec 2026): grey = not sent,
 * amber = sent and waiting, teal = opened their page, green = arrived. Blue is only for what you
 * can press. Always a word and an icon, never colour alone.
 */
export const GUEST_ICON: Record<GuestState, typeof Circle> = { belum: Circle, terkirim: Send, dibuka: Eye, hadir: UserCheck };

/** A guest's status as a small tinted pill: icon, word, and a count when given. */
export function GuestStatus({ state, count }: { state: GuestState; count?: number }) {
  const Icon = GUEST_ICON[state];
  return <span className={`${css.pill} ${css[`pill_${state}`]}`}><Icon size={12} aria-hidden />{count != null && <b>{count}</b>}{GUEST_WORD[state]}</span>;
}
