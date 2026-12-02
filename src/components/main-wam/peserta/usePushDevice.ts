"use client";

import { useCallback, useEffect, useState } from "react";
import { deviceLabel, keyBytes, pushDiagnosis, type PushDiagnosis } from "@/lib/pra-wam/push";
import { activeLang, t, type MessageKey } from "@/lib/main-wam/i18n";
import { PRA_WAM_PATH, praWamApi } from "@/lib/routes";
import { failText, mwRequest } from "./request";

/*
 * Notifikasi di HP for Main WAM (O03, S02): the same Web Push as Pra WAM's PushSwitch (one service
 * worker under /wam/, the same API and the same subscription), without Pra WAM's per-topic switches,
 * which S02 dropped (revisi 16 Nov malam). The permission is only asked from a tap (iOS needs a user
 * gesture; RISET §5); an iPhone outside the installed app gets the install guide instead, since
 * PushManager does not exist in a Safari tab.
 */

/*
 * Besides what this phone can do (ios-old, ios-install, in-app, browser-old, unsupported: pushDiagnosis),
 * `diagnosis` says what it is ("iPhone · iOS 17.2 · Safari"); Pengaturan shows it, and says something
 * only when the device cannot (KONTRAK §9 #45).
 */
export type PushState = "checking" | "unsupported" | "ios-install" | "ios-old" | "in-app" | "browser-old" | "not-ready" | "denied" | "off" | "on";

const SCOPE = `${PRA_WAM_PATH}/`;

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration(SCOPE)) ?? navigator.serviceWorker.register(`${PRA_WAM_PATH}/sw.js`, { scope: SCOPE });
}

/**
 * What this phone last did about notifications, kept on the phone: "on" once they were turned on (so a
 * subscription the push service let expire is renewed without a tap), "off" once the person turned
 * them off (never renewed behind their back). Anything else (never asked): nothing is renewed.
 */
const MEMORY = "mw-push";
const remember = (value: "on" | "off") => { try { window.localStorage.setItem(MEMORY, value); } catch { /* private window: nothing remembered */ } };
const remembered = (): string | null => { try { return window.localStorage.getItem(MEMORY); } catch { return null; } };

/** Opened from its icon (installed), not in a browser tab. */
export function isStandalone(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
}

/** The state a diagnosis puts a device in before anything is asked of it. */
const stateOf = (verdict: PushDiagnosis["verdict"]): PushState | null => verdict === "ok" ? null : verdict === "ios-browser" ? "ios-install" : verdict;

/**
 * `preview`: a fixed state, nothing asked of the phone or the server (dev-preview pages);
 * `previewUserAgent`: the device it pretends to be (and `previewStandalone`: opened from the icon).
 */
export function usePushDevice({ preview, previewUserAgent, previewStandalone }: { preview?: PushState; previewUserAgent?: string; previewStandalone?: boolean } = {}) {
  const [state, setState] = useState<PushState>(preview ?? "checking");
  const [diagnosis, setDiagnosis] = useState<PushDiagnosis | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (preview) {
      // A preview pretends to be a device, only to draw what Pengaturan says about it.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the first paint
      if (previewUserAgent) setDiagnosis(pushDiagnosis({ userAgent: previewUserAgent, standalone: previewStandalone ?? false, hasPush: true }));
      return;
    }
    let live = true;
    (async () => {
      const hasPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const found = pushDiagnosis({ userAgent: navigator.userAgent, standalone: isStandalone(), hasPush, touchPoints: navigator.maxTouchPoints ?? 0 });
      if (live) setDiagnosis(found);
      const blocked = stateOf(found.verdict);
      if (blocked) { if (live) setState(blocked); return; }
      try {
        const { data } = await mwRequest<{ publicKey: string | null }>(praWamApi.push);
        if (!live) return;
        if (!data.publicKey) { setState("not-ready"); return; }
        setPublicKey(data.publicKey);
        const existing = await (await registration()).pushManager.getSubscription();
        if (existing) {
          // Keep the server's list in step with this phone (it may have been removed there).
          await mwRequest(praWamApi.push, { method: "POST", json: { subscription: existing.toJSON(), device: deviceLabel(navigator.userAgent) } }).catch(() => undefined);
          remember("on");
          if (live) setState("on");
        } else if (Notification.permission === "granted" && remembered() === "on") {
          // Allowed but no subscription: the push service let the old one expire (or the browser dropped it). Subscribing again needs no tap.
          try {
            const fresh = await (await registration()).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) });
            await mwRequest(praWamApi.push, { method: "POST", json: { subscription: fresh.toJSON(), device: deviceLabel(navigator.userAgent) } });
            if (live) setState("on");
          } catch { if (live) setState("off"); }
        } else if (live) setState(Notification.permission === "denied" ? "denied" : "off");
      } catch {
        if (live) setState("off");
      }
    })();
    return () => { live = false; };
  }, [preview, previewUserAgent, previewStandalone]);

  /** Asks the phone (only from a tap) and subscribes. True when notifications are on. */
  const enable = useCallback(async (): Promise<boolean> => {
    if (!publicKey) return false;
    setBusy(true); setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "denied" : "off"); return false; }
      const reg = await registration();
      const subscription = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      await mwRequest(praWamApi.push, { method: "POST", json: { subscription: subscription.toJSON(), device: deviceLabel(navigator.userAgent) } });
      remember("on");
      setState("on");
      setMessage({ tone: "success", text: t(activeLang(), "peserta.push.enabled") });
      return true;
    } catch (problem) {
      setMessage({ tone: "error", text: problem instanceof Error && problem.name !== "MwRequestError" ? t(activeLang(), "peserta.push.refused") : failText(problem) });
      return false;
    } finally { setBusy(false); }
  }, [publicKey]);

  const disable = useCallback(async () => {
    setBusy(true); setMessage(null);
    try {
      const subscription = await (await registration()).pushManager.getSubscription();
      if (subscription) {
        await mwRequest(praWamApi.push, { method: "DELETE", json: { endpoint: subscription.endpoint } }).catch(() => undefined);
        await subscription.unsubscribe();
      }
      remember("off");
      setState("off");
    } catch (problem) { setMessage({ tone: "error", text: failText(problem) }); }
    finally { setBusy(false); }
  }, []);

  const test = useCallback(async () => {
    setBusy(true); setMessage(null);
    try {
      const { data } = await mwRequest<{ sent?: number } | null>(praWamApi.pushTest, { method: "POST" });
      setMessage({ tone: "success", text: data?.sent ? t(activeLang(), "peserta.push.sentN", { n: data.sent }) : t(activeLang(), "peserta.push.sent") });
    } catch (problem) { setMessage({ tone: "error", text: failText(problem) }); }
    finally { setBusy(false); }
  }, []);

  /** "Tes dengan aplikasi ditutup": the server sends one after a few seconds; the answer is how many. Throws what the person should read. */
  const testClosed = useCallback(async (): Promise<{ delay: number }> => {
    const { data } = await mwRequest<{ delay: number }>(praWamApi.pushTestLater, { method: "POST" });
    return data;
  }, []);

  return { state, diagnosis, busy, message, enable, disable, test, testClosed };
}

/** Pengaturan's pill for a state: "Aktif", "Mati", "Diblokir", "Pasang dulu", … */
export const pushWords: Record<PushState, { pill: MessageKey; tone: "success" | "neutral" | "warning" }> = {
  checking: { pill: "peserta.push.checking", tone: "neutral" },
  on: { pill: "peserta.push.on", tone: "success" },
  off: { pill: "peserta.push.off", tone: "neutral" },
  denied: { pill: "peserta.push.denied", tone: "warning" },
  "ios-install": { pill: "peserta.push.iosInstall", tone: "warning" },
  "ios-old": { pill: "peserta.push.iosOld", tone: "warning" },
  "in-app": { pill: "peserta.push.inApp", tone: "warning" },
  "browser-old": { pill: "peserta.push.browserOld", tone: "warning" },
  unsupported: { pill: "peserta.push.unsupported", tone: "neutral" },
  "not-ready": { pill: "peserta.push.notReady", tone: "neutral" },
};
