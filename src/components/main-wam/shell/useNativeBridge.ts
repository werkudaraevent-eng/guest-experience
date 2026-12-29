"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { badgeCall, resolveOpen } from "@/lib/main-wam/native-bridge";
import { vibrate } from "@/components/main-wam/vibrate";
import { isStandalone } from "@/components/main-wam/peserta/usePushDevice";

type BadgeNavigator = Navigator & { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };

/**
 * The app icon's badge follows the unread count (Badging API: Android and desktop installed apps,
 * iPhone 16.4+ for the home-screen app). Where it does not exist, nothing happens. It is cleared when
 * the bell is read (the count falls to 0 when Notifikasi marks everything read and the frame refreshes).
 */
export function useAppBadge(unread: number): void {
  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    // Only the installed app has an icon to put a number on.
    if (typeof nav.setAppBadge !== "function" || !isStandalone()) return;
    const call = badgeCall(unread);
    (("set" in call ? nav.setAppBadge(call.set) : nav.clearAppBadge?.()) ?? Promise.resolve()).catch(() => undefined);
  }, [unread]);
}

/**
 * A notification that arrives while WAM is on screen also vibrates the phone from the page itself (the
 * service worker's "wam-buzz"): Android only, and only after the person touched the page. An iPhone's web
 * has no vibration.
 */
export function useNotificationBuzz(): void {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; pattern?: unknown } | null;
      if (data?.type !== "wam-buzz" || !Array.isArray(data.pattern)) return;
      vibrate(data.pattern.filter((part): part is number => typeof part === "number"));
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);
}

/**
 * A tapped notification with WAM already open: the service worker asks this window to go to the
 * notification's screen itself, so the app does not reload (the worker falls back to navigating if
 * there is no answer). A change of "#…" only (an announcement's own sheet) goes through the
 * address the Notifikasi screen already listens to.
 */
export function useNotificationOpen(): void {
  const router = useRouter();
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type !== "wam-open" || typeof data.url !== "string") return;
      const target = resolveOpen(data.url, window.location.origin, { pathname: window.location.pathname, search: window.location.search });
      if (!target) return;
      event.ports[0]?.postMessage("ok");
      if (target.sameScreen) {
        window.history.pushState(window.history.state, "", target.href);
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      } else router.push(target.href);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);
}
