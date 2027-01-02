"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, MapPin } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Button, Sheet, useToast } from "@/components/main-wam/ui";
import { noteChange } from "@/lib/main-wam/changes";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { watchPaused } from "@/lib/main-wam/peserta/watch";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { activeMainWamBase } from "@/lib/main-wam/takeover";
import { distanceText, GATHER_HASH, type GatherAnswer, type GatherNotice, type GatherPing } from "@/lib/main-wam/titik";
import { mainWamApi } from "@/lib/routes";
import { bestFix, type FixFailure } from "./fix";
import { GATHER_ASK } from "./MyGatherNote";
import css from "./titik.module.css";

/** Once on this phone: the person read what the location is for and said yes. iPhones may forget their own permission; the app then asks the system again without repeating itself. */
const AGREED = "mw-titik-setuju";
/** The run whose "not allowed" sheet was shown. */
const TOLD = "mw-titik-ditolak";
const AGAIN_MS = 30_000;
const SNOOZE_MS = 10 * 60_000;
/** How long a tap on the notification waits for the frame to bring the point (the app was open from before it was turned on). */
const WANTED_MS = 20_000;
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

/** Not mwRequest: the screens kept on the phone stay as they are until the person is recorded (noteChange in `read`), and no failure is worth a word. */
async function send(ping: GatherPing): Promise<GatherAnswer | null> {
  try {
    const response = await fetch(mainWamApi.gather, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ping) });
    return response.ok ? ((await response.json()) as { data: GatherAnswer }).data : null;
  } catch { return null; }
}

type Result = { kind: "sampai" | "jauh" | "kasar" | "gagal"; name: string; time?: string; distance?: string };
const RESULT_TEXT = {
  sampai: { title: "titik.done.title", body: "titik.done.body" }, jauh: { title: "titik.far.title", body: "titik.far.body" },
  kasar: { title: "titik.coarse.title", body: "titik.coarse.body" }, gagal: { title: "titik.failed.title", body: "titik.failed.body" },
} as const;

/**
 * While panitia has a titik kumpul on (`point`; null for who is already there): reads the phone's position when the app is
 * opened, comes back to the front, or the menu changes, and sends it. The first time, a sheet says what it is for and waits
 * for a yes, before the system asks. Who tapped the notification (GATHER_HASH) or "Absen sekarang" has asked for it: the same
 * sheet, with the system's own question at once. Nothing is read without a point, after arriving, or on the camera and quiz screens. Being
 * recorded is said at once; why not (too far, too coarse) only to who pressed the button.
 */
export function GatherWatch({ point }: { point: GatherNotice }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const screen = mainWamScreen(pathname, "id", activeMainWamBase(pathname));
  const paused = watchPaused(pathname, !!screen?.camera);
  /** A sheet only over a menu's first screen, never over a game or something being filled in. */
  const mayAsk = screen?.level === "akar";
  const [sheet, setSheet] = useState<"tanya" | "ditolak" | null>(null);
  /** What came of a reading. Its own state: once recorded, `point` is gone with the next refresh and this stays until closed. */
  const [result, setResult] = useState<Result | null>(null);
  const [reading, setReading] = useState(false);
  const run = point?.run, name = point?.name ?? "";
  const state = useRef({ busy: false, over: "", lastRead: 0, snoozedUntil: 0, said: "", agreed: false, /** Until when a tap on the notification still waits for a point. */ wantedUntil: 0, /** "Absen sekarang" was pressed while a reading was under way: its outcome is told. */ waiting: false });

  const say = useCallback(async (why: "izin" | FixFailure) => {
    if (!run || state.current.said === `${run}:${why}`) return;
    const answer = await send({ run, state: why });
    if (answer) state.current.said = `${run}:${why}`;
    if (answer && !answer.open) state.current.over = run;
  }, [run]);

  const read = useCallback(async (pressed = false) => {
    if (!run) return;
    state.current.lastRead = Date.now();
    let asked = pressed;
    try {
      const position = await bestFix(pressed ? { keptMs: 0 } : undefined);
      const answer = await send({ run, position });
      asked ||= state.current.waiting;
      // Something else may be true by now: the next failure is said again.
      state.current.said = "";
      if (!answer) { state.current.lastRead = 0; if (asked) setResult({ kind: "gagal", name }); return; }
      if (!answer.open || answer.arrived) state.current.over = run;
      // Pressed for a point that was closed meanwhile: the frame is read again, and a newer point goes on by itself.
      if (asked && !answer.open) { state.current.wantedUntil = Date.now() + WANTED_MS; router.refresh(); }
      if (answer.arrived) {
        const time = hhmm(answer.at ?? new Date().toISOString(), lang);
        if (asked || mayAsk) setResult({ kind: "sampai", name, time });
        else toast.show({ text: t("titik.session.done", { name, time }), tone: "success" });
        // The session's card and its detail say it too.
        noteChange("POST");
        router.refresh();
      } else if (asked && answer.open) setResult(answer.state === "jauh" && answer.distanceM ? { kind: "jauh", name, distance: distanceText(answer.distanceM) } : { kind: answer.state === "kasar" ? "kasar" : "gagal", name });
    } catch (failure) {
      asked ||= state.current.waiting;
      const why: FixFailure = failure === "ditolak" ? "ditolak" : "gagal";
      if (why === "ditolak") { note(AGREED, null); state.current.agreed = false; state.current.snoozedUntil = Date.now() + SNOOZE_MS; }
      if (asked) { if (why === "ditolak") { note(TOLD, run); setSheet("ditolak"); } else setResult({ kind: "gagal", name }); }
      await say(why);
    } finally { state.current.waiting = false; }
  }, [run, name, say, t, toast, lang, mayAsk, router]);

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

  const allow = useCallback(async () => {
    if (state.current.busy) return;
    note(AGREED, "ya");
    state.current.agreed = true;
    setReading(true);
    state.current.busy = true;
    setSheet(now => (now === "ditolak" ? null : now));
    await read(true);
    state.current.busy = false;
    setReading(false);
    setSheet(now => (now === "tanya" ? null : now));
  }, [read]);
  /** Asked for by the person: the explanation stays on screen while the system asks and the position is read. */
  const start = useCallback(async () => {
    const now = state.current;
    if (!now.busy && (await permission()) === "denied") {
      if (run) note(TOLD, run);
      setSheet("ditolak");
      await say("ditolak");
      return;
    }
    if (now.busy) { now.waiting = true; return; }
    setSheet("tanya");
    await allow();
  }, [run, say, allow]);
  useEffect(() => {
    if (!run) return;
    const onAsk = () => void start();
    window.addEventListener(GATHER_ASK, onAsk);
    return () => window.removeEventListener(GATHER_ASK, onAsk);
  }, [run, start]);
  // The notification's tap, in a new window, in one already open, or from the list in Notifikasi.
  useEffect(() => {
    const take = () => {
      const now = state.current;
      if (window.location.hash === `#${GATHER_HASH}`) {
        // Taken off at once (null: Next keeps its own address in step), so going back or a refresh does not ask again.
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        now.wantedUntil = Date.now() + WANTED_MS;
        if (!run) router.refresh();
      }
      if (!run || now.over === run || Date.now() >= now.wantedUntil) return;
      now.wantedUntil = 0;
      void start();
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, [run, pathname, start, router]);
  const later = () => { state.current.snoozedUntil = Date.now() + SNOOZE_MS; setSheet(null); };

  const shown = result && RESULT_TEXT[result.kind];
  const outcome = <Sheet open={!!result} onClose={() => setResult(null)} history={false} locked={reading} title={shown ? t(shown.title) : ""}
    footer={result?.kind === "sampai" || !point ? <Button block onClick={() => setResult(null)}>{t("titik.done.ok")}</Button>
      : <div className={css.actions}>
        <Button block icon={<MapPin />} loading={reading} onClick={() => void allow()}>{t("titik.again")}</Button>
        <Button block variant="text" disabled={reading} onClick={() => setResult(null)}>{t("titik.ask.later")}</Button>
      </div>}>
    {result && shown && <div className={css.words}>
      {result.kind === "sampai" && <CircleCheck className={css.done} aria-hidden />}
      <p>{t(shown.body, { name: result.name, time: result.time ?? "", distance: result.distance ?? "" })}</p>
    </div>}
  </Sheet>;
  if (!point) return outcome;
  return <>
    {outcome}
    <Sheet open={sheet === "tanya"} onClose={later} history={false} locked={reading} title={t("titik.ask.title", { name })}
      footer={<div className={css.actions}>
        <Button block icon={<MapPin />} loading={reading} onClick={() => void allow()}>{t(reading ? "titik.ask.reading" : "titik.ask.ok")}</Button>
        <Button block variant="text" disabled={reading} onClick={later}>{t("titik.ask.later")}</Button>
      </div>}>
      <div className={css.words}>
        <p>{t("titik.ask.body")}</p>
        <ul><li>{t("titik.ask.use")}</li><li>{t("titik.ask.when")}</li><li>{t("titik.ask.see")}</li><li>{t("titik.ask.keep")}</li></ul>
      </div>
    </Sheet>
    <Sheet open={sheet === "ditolak"} onClose={() => setSheet(null)} history={false} title={t("titik.denied.title")}
      footer={<Button block onClick={() => setSheet(null)}>{t("titik.denied.ok")}</Button>}>
      <div className={css.words}><p>{t("titik.denied.body", { name })}</p></div>
    </Sheet>
  </>;
}
