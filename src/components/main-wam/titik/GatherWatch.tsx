"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Button, Sheet, useToast } from "@/components/main-wam/ui";
import { watchPaused } from "@/lib/main-wam/peserta/watch";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { activeMainWamBase } from "@/lib/main-wam/takeover";
import type { GatherAnswer, GatherNotice, GatherPing } from "@/lib/main-wam/titik";
import { mainWamApi } from "@/lib/routes";
import { bestFix, type FixFailure } from "./fix";
import css from "./titik.module.css";

/** Once on this phone: the person read what the location is for and said yes. iPhones may forget their own permission; the app then asks the system again without repeating itself. */
const AGREED = "mw-titik-setuju";
/** The run whose "not allowed" sheet was shown. */
const TOLD = "mw-titik-ditolak";
const AGAIN_MS = 30_000;
const SNOOZE_MS = 10 * 60_000;
/** The screen that was opened is drawn first. */
const SETTLE_MS = 800;

const note = (key: string, value?: string | null): string | null => {
  try {
    if (value === undefined) return window.localStorage.getItem(key);
    if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value);
  } catch { /* blocked storage: asked again next time */ }
  return null;
};

async function permission(): Promise<PermissionState> {
  try { return (await navigator.permissions.query({ name: "geolocation" })).state; } catch { return "prompt"; }
}

/** Not mwRequest: nothing a screen shows changes with it, so the screens kept on the phone stay (noteChange), and no failure is worth a word. */
async function send(ping: GatherPing): Promise<GatherAnswer | null> {
  try {
    const response = await fetch(mainWamApi.gather, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ping) });
    return response.ok ? ((await response.json()) as { data: GatherAnswer }).data : null;
  } catch { return null; }
}

/**
 * While panitia has a titik kumpul on (`point`; null for who is already there): reads the phone's position when the app is
 * opened, comes back to the front, or the menu changes, and sends it. The first time, a sheet says what it is for and waits
 * for a yes, before the system asks. Nothing is read without a point, after arriving, or on the camera and quiz screens.
 */
export function GatherWatch({ point }: { point: GatherNotice }) {
  const t = useT();
  const toast = useToast();
  const pathname = usePathname() ?? "";
  const screen = mainWamScreen(pathname, "id", activeMainWamBase(pathname));
  const paused = watchPaused(pathname, !!screen?.camera);
  /** A sheet only over a menu's first screen, never over a game or something being filled in. */
  const mayAsk = screen?.level === "akar";
  const [sheet, setSheet] = useState<"tanya" | "ditolak" | null>(null);
  const [reading, setReading] = useState(false);
  const run = point?.run, name = point?.name ?? "";
  const state = useRef({ busy: false, over: "", lastRead: 0, snoozedUntil: 0, said: "", agreed: false });

  const say = useCallback(async (why: "izin" | FixFailure) => {
    if (!run || state.current.said === `${run}:${why}`) return;
    const answer = await send({ run, state: why });
    if (answer) state.current.said = `${run}:${why}`;
    if (answer && !answer.open) state.current.over = run;
  }, [run]);

  const read = useCallback(async () => {
    if (!run) return;
    state.current.lastRead = Date.now();
    try {
      const position = await bestFix();
      const answer = await send({ run, position });
      // Something else may be true by now: the next failure is said again.
      state.current.said = "";
      if (!answer) { state.current.lastRead = 0; return; }
      if (!answer.open || answer.arrived) state.current.over = run;
      if (answer.arrived) toast.show({ text: t("titik.arrived", { name }), tone: "success" });
    } catch (failure) {
      const why: FixFailure = failure === "ditolak" ? "ditolak" : "gagal";
      if (why === "ditolak") { note(AGREED, null); state.current.agreed = false; state.current.snoozedUntil = Date.now() + SNOOZE_MS; }
      await say(why);
    }
  }, [run, name, say, t, toast]);

  const look = useCallback(async () => {
    const now = state.current;
    if (!run || paused || now.busy || now.over === run || document.visibilityState !== "visible" || navigator.onLine === false) return;
    now.busy = true;
    try {
      const allowed = await permission();
      if (allowed === "denied") {
        await say("ditolak");
        if (mayAsk && note(TOLD) !== run) { note(TOLD, run); setSheet("ditolak"); }
      } else if (now.agreed || note(AGREED)) {
        if (Date.now() - now.lastRead >= AGAIN_MS && Date.now() >= (allowed === "granted" ? 0 : now.snoozedUntil)) await read();
      } else {
        // Also when the phone already lets the app read it (for Momen or Misi): being counted present is another use, said first.
        await say("izin");
        if (mayAsk && Date.now() >= now.snoozedUntil) setSheet("tanya");
      }
    } finally { now.busy = false; }
  }, [run, paused, mayAsk, read, say]);

  useEffect(() => {
    if (!run) return;
    const timer = window.setTimeout(() => void look(), SETTLE_MS);
    const onShow = () => { if (document.visibilityState === "visible") void look(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [run, pathname, look]);

  async function allow() {
    note(AGREED, "ya");
    state.current.agreed = true;
    setReading(true);
    state.current.busy = true;
    await read();
    state.current.busy = false;
    setReading(false);
    setSheet(null);
  }
  const later = () => { state.current.snoozedUntil = Date.now() + SNOOZE_MS; setSheet(null); };

  if (!point) return null;
  return <>
    <Sheet open={sheet === "tanya"} onClose={later} history={false} locked={reading} title={t("titik.ask.title", { name })}
      footer={<div className={css.actions}>
        <Button block icon={<MapPin />} loading={reading} onClick={() => void allow()}>{t("titik.ask.ok")}</Button>
        <Button block variant="text" disabled={reading} onClick={later}>{t("titik.ask.later")}</Button>
      </div>}>
      <div className={css.words}>
        <p>{t("titik.ask.body")}</p>
        <ul><li>{t("titik.ask.when")}</li><li>{t("titik.ask.see")}</li><li>{t("titik.ask.keep")}</li></ul>
      </div>
    </Sheet>
    <Sheet open={sheet === "ditolak"} onClose={() => setSheet(null)} history={false} title={t("titik.denied.title")}
      footer={<Button block onClick={() => setSheet(null)}>{t("titik.denied.ok")}</Button>}>
      <div className={css.words}><p>{t("titik.denied.body", { name })}</p></div>
    </Sheet>
  </>;
}
