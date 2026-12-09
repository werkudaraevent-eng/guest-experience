"use client";

import { ChevronRight, Globe, Users } from "lucide-react";
import { GUEST_STATES, GUEST_WORD, MINISITE_WORD, MODE_NOUN, nextToSend, stateCounts, visitStatus, waLink, type Visit } from "@/lib/hosting/visit";
import css from "./hosting.module.css";

/**
 * The invitations of a visit in ONE card (8 Dec 2026, "hasil undangan masih jelek"): where they
 * stand in a word and one coloured bar, the guests as a single line (the total, opening a dialog
 * with everyone), the invitation page chosen (opening what it is), and the next send. Colours:
 * grey not sent, amber sent, teal opened, green arrived; each also written, never colour alone.
 */
export function InviteCard({ visit, today, canSend, onGuests, onPage, onSent }: {
  visit: Visit; today: string; canSend: boolean; onGuests(): void; onPage(): void; onSent(visitId: string, guestId: string): void;
}) {
  const counts = stateCounts(visit);
  const total = visit.guests.length;
  const status = visitStatus(visit, today);
  const next = canSend ? nextToSend(visit) : null;
  const noun = MODE_NOUN[visit.mode].toLowerCase();
  const guests = total === 0 ? `Belum ada ${noun}` : total === 1 ? visit.guests[0]!.name : `${total} ${visit.mode === "perusahaan" ? "perusahaan" : "tamu"}`;
  // Only the full invitation is a page of its own for each guest, so only it can tell "Dibuka".
  const states = visit.minisite === "lengkap" ? GUEST_STATES : GUEST_STATES.filter(state => state !== "dibuka");
  return <section className={css.invite} aria-label="Undangan">
    <div className={css.inviteHead}>
      <h3 className={css.inviteName}>Undangan</h3>
      <span className={css.statusWord} data-tone={status.tone}>{status.word}</span>
    </div>
    {total > 0 && <>
      <div className={css.stateBar} role="img" aria-label={states.filter(state => counts[state] > 0).map(state => `${counts[state]} ${GUEST_WORD[state].toLowerCase()}`).join(", ")}>
        {states.filter(state => counts[state] > 0).map(state => <i key={state} className={css[`seg_${state}`]} style={{ flexGrow: counts[state] }} />)}
      </div>
      <ul className={css.legend}>{states.filter(state => counts[state] > 0).map(state => <li key={state}><i className={css[`seg_${state}`]} aria-hidden /><b>{counts[state]}</b> {GUEST_WORD[state]}</li>)}</ul>
    </>}
    <div className={css.inviteRows}>
      <button type="button" className={css.inviteRow} onClick={onGuests} aria-label={`${MODE_NOUN[visit.mode]}: ${guests}. Buka daftar`}>
        <Users size={20} aria-hidden /><span className={css.inviteText}><span className={css.inviteKey}>{MODE_NOUN[visit.mode]}</span><span className={css.inviteVal}>{guests}</span></span><ChevronRight size={18} aria-hidden />
      </button>
      <button type="button" className={css.inviteRow} onClick={onPage} aria-label={`Halaman undangan: ${MINISITE_WORD[visit.minisite]}. Lihat detail`}>
        <Globe size={20} aria-hidden /><span className={css.inviteText}><span className={css.inviteKey}>Halaman undangan</span><span className={css.inviteVal}>{MINISITE_WORD[visit.minisite]}</span></span><ChevronRight size={18} aria-hidden />
      </button>
    </div>
    {next && <a className={css.cta} href={waLink(visit, next) ?? undefined} target="_blank" rel="noopener noreferrer" onClick={() => onSent(visit.id, next.id)}>Kirim ke {next.name}</a>}
    {next && <p className={`${css.small} ${css.center}`}>WhatsApp terbuka dengan pesan yang sudah siap. Tiap tamu dikirim sendiri.</p>}
  </section>;
}
