"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Component, createContext, startTransition, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { changedSince } from "@/lib/main-wam/changes";
import css from "./shell.module.css";

/*
 * Screens that stay (owner, 25 Dec 2026: the bottom menu loads once, what is in it stays current). Every
 * Main WAM page is read again on each visit, so moving between tabs showed the loading screen every time.
 * Now a screen opened before shows at once as it was last seen, while the server is asked again behind it;
 * the answer changes the same screen in place (no blink, no lost scroll). Only the first visit shows the skeleton.
 *
 * How: a page wraps what it draws in <KeepScreen>, its loading.tsx wraps the skeleton in <ScreenLoading>, and the
 * frame draws <KeptScreens> around them. On a first visit KeepScreen draws the screen itself. On a later one the
 * frame draws the kept copy next to both, so it is one and the same element from the loading state to the answer.
 *
 * Kept in memory only, by address: a reload, signing out or closing the app starts empty. Not for a screen that
 * copies what the server sent into its own state (a form, the camera, Galeri): an answer in place would not show there.
 */

/** Older than this, a copy says too little to be worth showing: the skeleton stands in, as on a first visit. */
export const KEEP_FOR_MS = 60 * 60_000;

/**
 * Back to a screen whose copy is at least this old: ask the server again. A quick look elsewhere costs nothing. A page whose
 * content seldom changes says a longer time (`freshFor`, with the same `unstable_dynamicStaleTime`, in seconds, so a tap does
 * not ask either). Whatever the time: once this phone has saved something, or the schedule's word moved (ScheduleWatch,
 * router.refresh), every screen is asked again.
 */
export const BACK_REFRESH_AFTER_MS = 30_000;

type Copy = { node: ReactNode; at: number };
type Shown = { address: string; node: ReactNode };

class Copies {
  private byAddress = new Map<string, Copy>();
  /** Every answer drawn so far: Next hands the same one again on Back, and it must not replace a newer one. */
  private seen = new WeakSet<object>();
  /** The address path on screen until now, and whether the one arriving comes from Back (the browser puts its scroll back itself). */
  private path: string | null = null;
  private back = false;

  /** The browser went to `path` in its history. */
  popped(path: string): void { if (path !== this.path) this.back = true; }
  arrived(path: string): void { this.path = path; this.back = false; }
  /** Another screen arrives, by a tap rather than Back. */
  isNewScreen(address: string): boolean { return !this.back && this.path !== address.split("?")[0]; }

  get(address: string): ReactNode | undefined {
    const copy = this.byAddress.get(address);
    return copy && Date.now() - copy.at < KEEP_FOR_MS ? copy.node : undefined;
  }
  age(address: string): number {
    const copy = this.byAddress.get(address);
    return copy ? Date.now() - copy.at : Infinity;
  }
  /** When the copy was drawn (0: none). */
  savedAt(address: string): number { return this.byAddress.get(address)?.at ?? 0; }
  isSeen(node: ReactNode): boolean {
    return typeof node === "object" && node !== null && this.seen.has(node);
  }
  save(address: string, node: ReactNode): void {
    if (typeof node === "object" && node !== null) this.seen.add(node);
    this.byAddress.set(address, { node, at: Date.now() });
  }
  drop(address: string): void { this.byAddress.delete(address); }
  clear(): void { this.byAddress.clear(); }
}

type Kept = {
  copies: Copies;
  /** Draw this address's copy in the frame, at once. */
  show: (address: string) => void;
  hide: (address: string) => void;
  /** The server's answer for the copy on screen. */
  update: (address: string, node: ReactNode) => void;
  /** An address whose copy failed to draw: its page draws itself, so the error lands in its error.tsx. */
  failed: string | null;
};

const KeptContext = createContext<Kept | null>(null);

class CopyBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** In the frame, around the screens. `lang`: copies in another language are let go when it changes. */
export function KeptScreens({ children, lang }: { children: ReactNode; lang?: string }) {
  const pathname = usePathname() ?? "";
  const [copies] = useState(() => new Copies());
  const [shown, setShown] = useState<Shown | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => () => copies.clear(), [copies, lang]);
  useEffect(() => {
    const onPop = () => copies.popped(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [copies]);
  // After the arriving screen's own layout effect (a child's runs first), which still reads the path it came from.
  useLayoutEffect(() => copies.arrived(pathname), [copies, pathname]);
  const value = useMemo<Kept>(() => ({
    copies, failed,
    show: address => {
      const node = copies.get(address);
      if (node === undefined) return;
      // Another screen opens at its top. Next leaves the scroll alone while the new screen's top is in view, which it is here: a copy is as tall as before, a skeleton is not.
      if (copies.isNewScreen(address) && !window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
      setShown({ address, node });
    },
    hide: address => setShown(now => (now?.address === address ? null : now)),
    update: (address, node) => startTransition(() => setShown(now => (now?.address === address ? { address, node } : now))),
  }), [copies, failed]);
  return <KeptContext.Provider value={value}>
    {children}
    {shown && <CopyBoundary key={shown.address} onFail={() => { copies.drop(shown.address); setFailed(shown.address); setShown(null); }}>{shown.node}</CopyBoundary>}
  </KeptContext.Provider>;
}

/** The address this screen was opened at. Fixed: a sheet with its own address (Detail sesi) opens over a screen that stays. */
function useOpenedAt(): string {
  const pathname = usePathname() ?? "";
  const search = useSearchParams()?.toString() ?? "";
  const [address] = useState(search ? `${pathname}?${search}` : pathname);
  return address;
}

/** Whether the frame draws this address's copy; decided once, as the screen opens. */
function useKeptCopy(address: string): { kept: Kept | null; hosted: boolean } {
  const kept = useContext(KeptContext);
  const [had] = useState(() => kept?.copies.get(address) !== undefined);
  const hosted = had && kept?.failed !== address;
  const show = kept?.show;
  const hide = kept?.hide;
  useLayoutEffect(() => {
    if (!hosted || !show || !hide) return;
    show(address);
    return () => hide(address);
  }, [hosted, show, hide, address]);
  return { kept, hosted };
}

/** Where the screen would be: Next looks for the page's first element to start a new screen at its top. */
const Place = () => <div className={css.keptPlace} aria-hidden />;

/** Around what a page draws: kept for the next visit, and changed in place when the server answers. */
export function KeepScreen({ children, freshFor = BACK_REFRESH_AFTER_MS }: { children: ReactNode; /** How long the copy stands without asking, in ms. */ freshFor?: number }) {
  const router = useRouter();
  const address = useOpenedAt();
  const { kept, hosted } = useKeptCopy(address);
  const copies = kept?.copies;
  const update = kept?.update;
  // Back, or a tap within the page's `unstable_dynamicStaleTime`: Next gives the answer it already had, without asking the server. Ask when that was a while ago, so this screen is current too.
  const [reused] = useState(() => !!copies?.isSeen(children) && (copies.age(address) >= freshFor || changedSince(copies.savedAt(address))));
  useEffect(() => { if (reused) router.refresh(); }, [reused, router]);
  useLayoutEffect(() => {
    if (!copies || !update) return;
    if (copies.isSeen(children)) return;
    copies.save(address, children);
    if (hosted) update(address, children);
  }, [children, copies, update, address, hosted]);
  return hosted ? <Place /> : children;
}

/** Around a loading.tsx's skeleton: the screen as it was last seen instead, when there is one. */
export function ScreenLoading({ children }: { children: ReactNode }) {
  const { hosted } = useKeptCopy(useOpenedAt());
  return hosted ? <Place /> : children;
}

/** Let every kept screen go: what they show no longer holds (Mode demo's "Lihat sebagai"). */
export function useForgetScreens(): () => void {
  const copies = useContext(KeptContext)?.copies;
  return useMemo(() => () => copies?.clear(), [copies]);
}
