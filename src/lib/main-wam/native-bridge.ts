/*
 * What the installed app does with Web Push besides showing it (KONTRAK §9 #45), the pure parts:
 * where a tapped notification goes when a WAM window is already open, and the app icon's badge.
 * The service worker (public/wam/sw.js) sends {type: "wam-open", url}; the shell (useNativeBridge)
 * answers on the message's port, so the worker knows the window took it and need not reload it.
 */

/** Where an open window goes for a notification's address: a path on this site, and whether only the "#…" differs from where it is. */
export function resolveOpen(url: string, origin: string, here: { pathname: string; search: string }): { href: string; sameScreen: boolean } | null {
  let target: URL;
  try { target = new URL(url, origin); } catch { return null; }
  if (target.origin !== origin) return null;
  return { href: `${target.pathname}${target.search}${target.hash}`, sameScreen: target.pathname === here.pathname && target.search === here.search };
}

/** The badge call for an unread count: a number on the icon, or none (0 clears it). */
export const badgeCall = (unread: number): { set: number } | { clear: true } => (unread > 0 ? { set: Math.min(Math.floor(unread), 99) } : { clear: true });
