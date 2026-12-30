"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { CalendarCheck, ChartGantt, Home, LogOut, Settings2 } from "lucide-react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { Avatar } from "@/components/pra-wam/Avatar";
import styles from "@/components/pra-wam/pra-wam.module.css";
import { Sheet } from "@/components/pra-wam/Sheet";
import { ThemeSwitch } from "@/components/pra-wam/ThemeSwitch";
import { Notice } from "@/components/ui";
import type { WamTheme } from "@/lib/pra-wam/theme";
import { BOOKING_PATH, bookingPath, praWamApi } from "@/lib/routes";
import css from "./room.module.css";
import { RoomBookingProvider } from "./RoomBooking";

export type RoomMember = { id: string; name: string; nickname: string; department: string; photo: string | null };
const Account = createContext<() => void>(() => undefined);

/**
 * The frame of Booking Ruangan (30 Des 2026), as Pra WAM's: on a phone a floating bottom bar, on a
 * desktop a top bar with the places in the middle and the person on the right. The person (their
 * photo on Beranda on a phone) opens Akun: light or dark, and Keluar. Kelola shows only for the
 * administration staff.
 */
export function RoomFrame({ member, canManage, theme: saved, children }: { member: RoomMember; canManage: boolean; theme: WamTheme; children: ReactNode }) {
  const path = usePathname();
  const [account, setAccount] = useState(false);
  const [theme, setTheme] = useState(saved);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const places = [
    { href: bookingPath.home, label: "Beranda", icon: <Home aria-hidden />, on: path === bookingPath.home },
    { href: bookingPath.mine, label: "Agenda", icon: <CalendarCheck aria-hidden />, on: path.startsWith(bookingPath.mine) },
    { href: bookingPath.rooms(), label: "Timeline", icon: <ChartGantt aria-hidden />, on: path.startsWith(bookingPath.rooms()) },
    ...(canManage ? [{ href: bookingPath.manage(), label: "Kelola", icon: <Settings2 aria-hidden />, on: path.startsWith(bookingPath.manage()) }] : []),
  ];
  const who = member.nickname || member.name;
  async function leave() {
    setLeaving(true); setError(null);
    try { await praWamRequest(praWamApi.logout, { method: "POST" }); }
    catch (problem) { setLeaving(false); setError(errorText(problem)); return; }
    window.location.replace(bookingPath.login());
  }

  return <div className={`${styles.app} ${styles.appView}`}>
    <RoomBookingProvider meId={member.id}><Account.Provider value={() => setAccount(true)}>
      <header className={styles.topBar}>
        <Link className={styles.topBrand} href={bookingPath.home}><span aria-hidden />Booking Ruangan</Link>
        <nav className={styles.topNav} aria-label="Menu utama">{places.map(place =>
          <Link key={place.label} className={styles.topItem} href={place.href} aria-current={place.on ? "page" : undefined}>{place.icon}<span>{place.label}</span></Link>)}</nav>
        <div className={styles.topRight}>
          <button type="button" className={`${styles.person} ${css.person}`} onClick={() => setAccount(true)} aria-haspopup="dialog" aria-label={`Akun ${who}`}>
            <Avatar name={member.name} photo={member.photo} size="md" decorative /><span><strong>{who}</strong><small>{member.department}</small></span>
          </button>
        </div>
      </header>
      <div className={styles.frame}><main className={styles.main} id="isi">{children}</main></div>
      <nav className={styles.bottomNav} aria-label="Menu utama">{places.map(place =>
        <Link key={place.label} className={styles.navItem} href={place.href} aria-current={place.on ? "page" : undefined}>{place.icon}<span>{place.label}</span></Link>)}</nav>
      <Sheet open={account} onClose={() => setAccount(false)} title="Akun" subtitle={[member.name, member.department].filter(Boolean).join(" · ")}
        footer={<button type="button" className="button button--secondary" disabled={leaving} onClick={() => void leave()}><LogOut size={18} aria-hidden /> {leaving ? "Keluar…" : "Keluar"}</button>}>
        {error && <Notice tone="error">{error}</Notice>}
        <p className={styles.sectionLabel}>Tampilan</p>
        <ThemeSwitch initial={theme} path={BOOKING_PATH} onChoose={setTheme} />
      </Sheet>
    </Account.Provider></RoomBookingProvider>
  </div>;
}

/** The person's photo at the top of Beranda on a phone, opening Akun. */
export function AccountPhoto({ name, photo, className }: { name: string; photo: string | null; className: string }) {
  const open = useContext(Account);
  return <button type="button" className={`${className} ${css.person}`} onClick={open} aria-haspopup="dialog" aria-label="Akun dan tampilan"><Avatar name={name} photo={photo} size="md" decorative /></button>;
}
