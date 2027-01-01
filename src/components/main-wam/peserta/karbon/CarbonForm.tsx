"use client";

import { useId, useState, type ReactNode } from "react";
import { Bike, Car, Check, ClipboardList, CupSoda, Laptop, Lock, Minus, Plus, Route, Smartphone, TrainFront, type LucideIcon } from "lucide-react";
import { CARBON_EXTRA_LIMIT, CARBON_OWN_MAX_KM, draftProblems, kgText, stepExtra, tripKinds, tripNote, type CarbonDraft, type ExtraKey, type PersonalCarbonResult } from "@/lib/main-wam/peserta/carbon-saya";
import { OWN_MODES, ownTripValid, type OwnMode, type OwnTrip } from "@/lib/pra-wam/carbon";
import { number } from "@/lib/main-wam/i18n";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Banner, Button, List, ListRow, Segmented, Sheet, SwitchRow, TextField } from "@/components/main-wam/ui";
import { KarbonPointHint } from "@/components/main-wam/poin/PointHint";
import type { SourceKey } from "@/lib/main-wam/peserta/carbon";
import { SourceIcon } from "./SourceIcon";
import { useHold } from "./use-hold";
import css from "./karbon.module.css";

const NEW_TRIP: OwnTrip = { from: "", mode: "mobil", km: 0, roundTrip: true };
const MODE_ICON: Record<OwnMode, LucideIcon> = { mobil: Car, motor: Bike, kereta: TrainFront, lainnya: Route };
const EXTRA: { key: ExtraKey; icon: LucideIcon; source: SourceKey; label: "bottles" | "laptop" | "phone"; unit: "bottles" | "hours" | "times"; tile: "botol" | "laptop" | "hp" }[] = [
  { key: "bottles", icon: CupSoda, source: "makan", label: "bottles", unit: "bottles", tile: "botol" },
  { key: "laptopHours", icon: Laptop, source: "perangkat", label: "laptop", unit: "hours", tile: "laptop" },
  { key: "phoneCharges", icon: Smartphone, source: "perangkat", label: "phone", unit: "times", tile: "hp" },
];

/**
 * "Kamu isi": everything the person fills in, and only that, with Simpan right under it (owner, 26 Dec 2026). Three counts
 * (plastic bottles, laptop hours, phone charges: minus, the number itself, plus) and "Berangkat sendiri", a row that opens a
 * sheet (from where, by what, how far, round trip) for a person who does not go with the group. The figure on top follows
 * every change; Simpan keeps it and waits for the server, its error right above the button. Closed (a week after the
 * event) it only shows; without storage it counts but says it cannot be saved yet.
 */
export function CarbonForm({ result, draft, onDraft, open: editable, storage, saving, error, onSave, points = null, sample = false, initialSheet = false }: {
  result: PersonalCarbonResult;
  draft: CarbonDraft;
  onDraft: (draft: CarbonDraft) => void;
  open: boolean;
  storage: "ok" | "waiting";
  saving: boolean;
  error: string;
  onSave: () => void;
  /** The points for filling it in; null: no note. */
  points?: number | null;
  sample?: boolean;
  /** Previews: the "Berangkat sendiri" sheet open from the start. */
  initialSheet?: boolean;
}) {
  const t = useT();
  const { lang } = useLang();
  const titleId = useId();
  const noteId = useId();
  const [sheet, setSheet] = useState(initialSheet);
  const [local, setLocal] = useState<OwnTrip>(draft.own ?? NEW_TRIP);
  const [sheetTried, setSheetTried] = useState(false);
  const problems = draftProblems(draft);

  const openSheet = () => { setLocal(draft.own ?? NEW_TRIP); setSheetTried(false); setSheet(true); };
  const applyOwn = () => {
    if (!ownTripValid(local)) { setSheetTried(true); return; }
    onDraft({ ...draft, own: { ...local, from: local.from.trim() } });
    setSheet(false);
  };
  const withGroup = () => { onDraft({ ...draft, own: null }); setSheet(false); };
  const localBad = sheetTried && !ownTripValid(local);
  const own = result.basis.own;

  return <form className={css.section} noValidate aria-labelledby={titleId} aria-busy={saving || undefined} onSubmit={event => { event.preventDefault(); if (editable && storage === "ok" && !saving && !problems.any) onSave(); }}>
    <div>
      <h2 id={titleId} className={css.sectionTitle}>{t("peserta.carbon.form.title")}</h2>
      {/* The counts are one total for the whole WAM: a new save replaces it (owner, 1 Jan 2027: keep the total, say so). */}
      {editable && <p id={noteId} className={css.formNote}>{t("peserta.carbon.form.totalNote")}</p>}
      {points !== null && editable && <KarbonPointHint points={points} />}
    </div>
    <List>
      {EXTRA.map(item => <CountRow key={item.key} icon={<SourceIcon of={item.source} icon={item.icon} />} label={t(`peserta.carbon.form.${item.label}`)} unit={t(`peserta.carbon.form.unit.${item.unit}`)} limit={CARBON_EXTRA_LIMIT[item.key]}
        kg={kgText(result.tiles[item.tile], lang)} value={draft[item.key]} over={problems.extra[item.key]} noteId={editable ? noteId : undefined} disabled={!editable} onValue={value => onDraft({ ...draft, [item.key]: value })} />)}
      {(editable || own) && <ListRow leading={<SourceIcon of="perjalanan" icon={own ? MODE_ICON[own.mode] : Car} />} title={t("peserta.carbon.form.ownTitle")}
        sub={own ? `${t("peserta.carbon.form.ownSummary", { from: own.from })} · ${tripKinds(result, lang)}` : t("peserta.carbon.form.ownHint")}
        value={own ? <b className={css.kg}>{kgText(result.tiles.perjalanan, lang)}</b> : undefined} {...(editable ? { onClick: openSheet, "aria-haspopup": "dialog" as const } : {})} />}
    </List>

    {error && <p className={css.saveError} role="alert">{error}</p>}
    {!editable
      ? <Banner tone="info">{t("peserta.carbon.form.closed")}</Banner>
      : <>
        {storage === "waiting" && <Banner tone="warning">{t("peserta.carbon.form.waiting")}</Banner>}
        {sample && <p className={css.formNote}>{t("peserta.carbon.form.sample")}</p>}
        <Button type="submit" block loading={saving} loadingLabel={t("peserta.carbon.form.saving")} icon={<Check />} disabled={storage === "waiting"}>{t("peserta.carbon.form.save")}</Button>
      </>}

    <Sheet open={sheet} onClose={() => setSheet(false)} title={t("peserta.carbon.form.ownTitle")} subtitle={t("peserta.carbon.form.ownLead")}
      footer={<Button block onClick={applyOwn}>{t("peserta.carbon.form.ownDone")}</Button>}>
      <div className={css.sheetBody}>
        <TextField label={t("peserta.carbon.form.ownFrom")} value={local.from} maxLength={80} placeholder={t("peserta.carbon.form.ownFromHint")}
          error={localBad && !local.from.trim() ? t("peserta.carbon.form.ownError") : undefined} onChange={event => setLocal({ ...local, from: event.target.value })} />
        <div className={css.sheetGroup}>
          <span className={css.sheetLabel}>{t("peserta.carbon.form.ownMode")}</span>
          <Segmented label={t("peserta.carbon.form.ownMode")} value={local.mode} onChange={mode => setLocal({ ...local, mode: mode as OwnMode })}
            options={OWN_MODES.map(mode => ({ value: mode.key, label: t(`peserta.carbon.form.mode.${mode.key}`) }))} />
        </div>
        {local.mode === "lainnya"
          ? <p className={css.formNote}>{t("peserta.carbon.form.ownOther")}</p>
          : <TextField label={t("peserta.carbon.form.ownKm")} suffix={t("peserta.carbon.form.unit.km")} type="number" inputMode="numeric" min={1} max={CARBON_OWN_MAX_KM} placeholder="0"
            value={local.km ? String(local.km) : ""} help={t("peserta.carbon.form.ownKmHelp")}
            error={localBad && !(local.km > 0 && local.km <= CARBON_OWN_MAX_KM) ? t("peserta.carbon.form.ownError") : undefined}
            onChange={event => setLocal({ ...local, km: Math.max(0, Number(event.target.value) || 0) })} />}
        <SwitchRow title={t("peserta.carbon.form.ownRound")} checked={local.roundTrip} onChange={roundTrip => setLocal({ ...local, roundTrip })} />
        {draft.own && <Button variant="text" size="m" onClick={withGroup}>{t("peserta.carbon.form.group")}</Button>}
      </div>
    </Sheet>
  </form>;
}

/** "Dari data acara": what the committee filled in, one row each with what was counted and its kilograms. The group's trip is not here once the person travels on their own; what the panitia added during the event is one row, only once there is something. */
export function CarbonData({ result }: { result: PersonalCarbonResult }) {
  const t = useT();
  const { lang } = useLang();
  const titleId = useId();
  const { basis, assumed } = result;
  const nights = number(lang, basis.nights);
  const room = result.hotelFrom === "tagihan" ? t("peserta.carbon.me.note.hotelBills")
    : result.hotelFrom === "rata" ? t("peserta.carbon.me.note.hotelAverage")
      : basis.roomOccupants > 1 ? t("peserta.carbon.me.note.roomShared", { nights, n: number(lang, basis.roomOccupants) }) : t("peserta.carbon.me.note.roomAlone", { nights });
  const kg = (value: number, estimated = false) => <b className={css.kg}>{estimated && value > 0 ? "≈" : ""}{kgText(value, lang)}</b>;
  return <section className={css.section} aria-labelledby={titleId}>
    <h2 id={titleId} className={css.sectionTitle}>{t("peserta.carbon.form.fromData")}<Lock aria-hidden /></h2>
    <List>
      <ListRow leading={<SourceIcon of="hotel" />} title={t("peserta.carbon.form.room")} sub={room} value={kg(result.tiles.kamar, assumed.hotel)} />
      {!basis.own && <ListRow leading={<SourceIcon of="perjalanan" />} title={t("peserta.carbon.form.trip")} sub={tripNote(result, lang)} value={kg(result.tiles.perjalanan, assumed.perjalanan)} />}
      <ListRow leading={<SourceIcon of="makan" />} title={t("peserta.carbon.form.meals")} sub={t("peserta.carbon.note.meals", { n: number(lang, basis.meals) })} value={kg(result.tiles.makan)} />
      {result.tiles.tambahan > 0 && <ListRow leading={<SourceIcon of="sampah" icon={ClipboardList} />} title={t("peserta.carbon.form.extra")} sub={t("peserta.carbon.form.extraSub")} value={kg(result.tiles.tambahan)} />}
    </List>
  </section>;
}

/** One count: its name, its unit and kilograms, and minus, the number (it can be typed), plus; held, minus and plus keep counting. On a phone narrower than 390 the control stands under the words. */
function CountRow({ icon, label, unit, limit, kg, value, over, noteId, disabled, onValue }: { icon: ReactNode; label: string; unit: string; limit: number; kg: string; value: string; over: boolean; noteId?: string; disabled: boolean; onValue: (value: string) => void }) {
  const t = useT();
  const { lang } = useLang();
  const id = useId();
  const count = Number(value) || 0;
  const step = (by: 1 | -1) => () => { const next = stepExtra(value, by, limit); if (Number(next) !== count) onValue(next); return Number(next) > 0 && Number(next) < limit; };
  const less = useHold(step(-1));
  const more = useHold(step(1));
  return <div className={css.count}>
    {icon}
    <span className={css.countText}>
      <label htmlFor={id} className={css.countLabel}>{label}</label>
      <span id={`${id}-kg`} className={css.countSub}>{unit} · {kg}</span>
    </span>
    <span className={css.stepper} data-disabled={disabled || undefined} data-error={over || undefined}>
      <button type="button" aria-label={t("peserta.carbon.form.less", { what: label })} disabled={disabled || count <= 0} {...less}><Minus aria-hidden /></button>
      <input id={id} type="number" inputMode="decimal" min={0} max={limit} placeholder="0" disabled={disabled} value={value} aria-invalid={over || undefined} aria-describedby={`${over ? `${id}-salah ` : ""}${id}-kg${noteId ? ` ${noteId}` : ""}`} onChange={event => onValue(event.target.value)} />
      <button type="button" aria-label={t("peserta.carbon.form.more", { what: label })} disabled={disabled || count >= limit} {...more}><Plus aria-hidden /></button>
    </span>
    {over && <span id={`${id}-salah`} className={css.countError}>{t("peserta.carbon.form.max", { n: number(lang, limit), unit })}</span>}
  </div>;
}
