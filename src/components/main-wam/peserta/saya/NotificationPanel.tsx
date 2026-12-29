"use client";

import { useEffect, useState } from "react";
import { Bell, BookOpen, CircleCheck, Send, Timer } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import type { MessageKey } from "@/lib/main-wam/i18n";
import { causeGroup, deviceParts, incompatibility, installGuess } from "@/lib/main-wam/peserta/push-device";
import { Banner, Button, List, Spinner, SwitchRow } from "@/components/main-wam/ui";
import { MwRequestError, failText } from "../request";
import { InstallSteps } from "../InstallSteps";
import type { usePushDevice } from "../usePushDevice";
import own from "./notif-panel.module.css";
import css from "../peserta.module.css";

/** "Tes dengan aplikasi ditutup": from the tap to the answer. */
export type ClosedPhase = { step: "idle" } | { step: "counting"; endsAt: number } | { step: "asked" } | { step: "yes" } | { step: "no" };
const GRACE_MS = 5_000;

/**
 * "Tes dengan aplikasi ditutup": the server sends one push after ±15 seconds (not holding the
 * connection), the screen counts down "Tutup aplikasi sekarang dan kunci layar", and afterwards asks
 * "Sudah muncul?". Yes ends well; No lists the causes that fit this system (battery saver, Focus, a
 * withdrawn permission, an app not installed). The countdown is time-based, so it is right when the
 * person comes back to a page the phone had put to sleep.
 */
function ClosedTest({ push, initial }: { push: ReturnType<typeof usePushDevice>; initial?: ClosedPhase }) {
  const t = useT();
  const [phase, setPhase] = useState<ClosedPhase>(initial ?? { step: "idle" });
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (phase.step !== "counting") return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= phase.endsAt + GRACE_MS) setPhase({ step: "asked" });
    };
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [phase]);

  async function start() {
    setBusy(true); setProblem(null);
    try {
      const { delay } = await push.testClosed();
      setNow(Date.now());
      setPhase({ step: "counting", endsAt: Date.now() + delay * 1000 });
    } catch (error) { setProblem(error instanceof MwRequestError ? failText(error) : t("err.noConnection")); }
    finally { setBusy(false); }
  }

  const left = phase.step === "counting" ? Math.max(0, Math.ceil((phase.endsAt - now) / 1000)) : 0;
  const group = causeGroup(push.diagnosis);
  return <div className={own.closed} data-idle={phase.step === "idle" || undefined} aria-live="polite">
    {phase.step === "idle" && <>
      <Button variant="secondary" icon={<Timer />} loading={busy} loadingLabel={t("peserta.login.sending")} onClick={start}>{t("peserta.closed.start")}</Button>
      <p className={own.hint}>{t("peserta.closed.hint")}</p>
    </>}
    {phase.step === "counting" && <div className={own.count}>
      {left > 0 && <span className={own.countNumber} aria-hidden>{left}</span>}
      <p className={own.countText}>{left > 0 ? t("peserta.closed.counting", { n: left }) : t("peserta.closed.sending")}</p>
    </div>}
    {phase.step === "asked" && <>
      <p className={own.ask}>{t("peserta.closed.ask")}</p>
      <div className={own.answers}>
        <Button variant="secondary" onClick={() => setPhase({ step: "yes" })}>{t("peserta.closed.yes")}</Button>
        <Button variant="secondary" onClick={() => setPhase({ step: "no" })}>{t("peserta.closed.no")}</Button>
      </div>
    </>}
    {phase.step === "yes" && <>
      <p className={own.ok}><CircleCheck aria-hidden />{t("peserta.closed.ok")}</p>
      <Button variant="secondary" onClick={() => setPhase({ step: "idle" })}>{t("peserta.closed.again")}</Button>
    </>}
    {phase.step === "no" && <>
      <p className={own.ask}>{t("peserta.closed.causes")}</p>
      <ul className={own.causes}>
        {[1, 2, 3, 4].map(n => <li key={n}>{t(`peserta.closed.cause.${group}.${n}` as MessageKey)}</li>)}
      </ul>
      <p className={own.hint}>{t("peserta.closed.cause.last")}</p>
      <Button variant="secondary" onClick={() => setPhase({ step: "idle" })}>{t("peserta.closed.again")}</Button>
    </>}
    {problem && <p className={`${css.status} ${css.statusError}`} role="alert">{problem}</p>}
  </div>;
}

/**
 * Pengaturan → Notifikasi, "Detail notifikasi" (KONTRAK §9 #45), from top to bottom: what this phone is
 * ("iPhone · iOS 17.2 · Safari"); ONE message only when it cannot take notifications (iOS below 16.4,
 * an in-app browser, a browser too old, a Safari tab not yet on the Home Screen); Aktifkan notifikasi
 * (the permission is only asked from this tap) or, when on, the switch that turns them off; how to add the
 * app and turn them on; the tests; what to set on the phone so they ring and vibrate. A device that can gets no warning: only "Aktif di HP ini".
 */
export function NotificationPanel({ push, onHow, closed }: { push: ReturnType<typeof usePushDevice>; onHow: () => void; closed?: ClosedPhase }) {
  const { state, busy, message, diagnosis } = push;
  const t = useT();
  const parts = diagnosis ? deviceParts(diagnosis, t("peserta.device.other")) : [];
  const why = incompatibility(diagnosis);
  const guess = diagnosis ? installGuess(diagnosis) : undefined;
  const canAsk = state === "on" || state === "off" || state === "denied";
  return <div className={css.sheetStack}>
    {state === "checking" && <Spinner label={t("peserta.settings.checkingPhone")} />}
    {parts.length > 0 && state !== "checking" && <p className={own.device}>
      <span className={own.deviceLabel}>{t("peserta.device.label")}</span>
      <span className={own.deviceText}>{parts.join(" · ")}</span>
    </p>}
    {why && <Banner tone="warning">{t(why.key, why.vars)}</Banner>}
    {state === "off" && <div className={own.group}>
      <Button icon={<Bell />} loading={busy} loadingLabel={t("peserta.login.sending")} onClick={() => push.enable()}>{t("peserta.notifpanel.enable")}</Button>
      <p className={own.hint}>{t("peserta.notifpanel.enableHint")}</p>
    </div>}
    {state === "on" && <List plain bleed>
      <SwitchRow inList title={t("peserta.settings.phoneSwitch")} sub={t("peserta.settings.activeHere")} checked onChange={() => push.disable()} />
    </List>}
    {state === "on" && <div className={own.group}>
      <h3 className={own.groupTitle}>{t("peserta.notifpanel.testGroup")}</h3>
      <Button variant="secondary" icon={<Send />} loading={busy} loadingLabel={t("peserta.login.sending")} onClick={() => push.test()}>{t("peserta.settings.sendTest")}</Button>
      <ClosedTest push={push} initial={closed} />
      <p className={own.hint}>{t("peserta.settings.testHint")}</p>
    </div>}
    {state === "on" && <div className={own.group}>
      <h3 className={own.groupTitle}>{t("peserta.loud.title")}</h3>
      <ul className={own.causes}>
        {[1, 2, 3].map(n => <li key={n}>{t(`peserta.loud.${causeGroup(diagnosis)}.${n}` as MessageKey)}</li>)}
      </ul>
    </div>}
    {state === "denied" && <>
      <Banner tone="warning" title={t("peserta.settings.blocked")} />
      <InstallSteps part="izin" guess={guess} />
    </>}
    {state === "ios-install" && <>
      {!why && <Banner tone="info" title={t("peserta.settings.installFirst")}>{t("peserta.settings.iosOnly")}</Banner>}
      <InstallSteps guess={guess} />
    </>}
    {state === "unsupported" && <p className={css.textMuted}>{t("peserta.settings.unsupported")}</p>}
    {state === "not-ready" && <p className={css.textMuted}>{t("peserta.settings.notReady")}</p>}
    {message && <p className={`${css.status} ${message.tone === "error" ? css.statusError : ""}`} role={message.tone === "error" ? "alert" : "status"}>{message.text}</p>}
    {canAsk && <Button variant="secondary" icon={<BookOpen />} onClick={onHow}>{t("peserta.notifpanel.how")}</Button>}
    {(state === "on" || state === "off") && <p className={css.textMuted}>{t("peserta.settings.quiet")}</p>}
  </div>;
}
