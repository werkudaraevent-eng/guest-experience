"use client";

import { useId, useState } from "react";
import { Bike, Bus, Car, Check, Plus, Trash2, Utensils, type LucideIcon } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { SourceIcon } from "@/components/main-wam/peserta/karbon/SourceIcon";
import { ScreenSection } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, List, ListRow, Segmented, Sheet, SwitchRow, TextField, useToast } from "@/components/main-wam/ui";
import { clock, number, shortDateOfInstant } from "@/lib/main-wam/i18n";
import { carbonExtraSchema, EXTRA_KINDS, EXTRA_LIMIT, EXTRA_VEHICLES, extraKg, type CarbonExtraBoard, type CarbonExtraInput, type CarbonExtraKind, type CarbonExtraRow, type CarbonExtraVehicle } from "@/lib/main-wam/panitia/carbon-extra";
import { kgText } from "@/lib/main-wam/peserta/carbon-saya";
import { wibTime } from "@/lib/main-wam/rundown";
import { mainWamApi } from "@/lib/routes";
import karbon from "@/components/main-wam/peserta/karbon/karbon.module.css";

/** What is being typed: every field of every kind, so switching the kind loses nothing. */
type Draft = { kind: CarbonExtraKind; note: string; portions: string; vehicle: CarbonExtraVehicle; km: string; vehicles: string; roundTrip: boolean; kg: string };
const EMPTY: Draft = { kind: "makan", note: "", portions: "", vehicle: "mobil", km: "", vehicles: "1", roundTrip: true, kg: "" };
const VEHICLE_ICON: Record<CarbonExtraVehicle, LucideIcon> = { mobil: Car, bus: Bus, motor: Bike };

const draftOf = (input: CarbonExtraInput): Draft => ({
  ...EMPTY, kind: input.kind, note: input.note,
  ...(input.kind === "makan" ? { portions: String(input.portions) } : {}),
  ...(input.kind === "perjalanan" ? { vehicle: input.vehicle, km: String(input.km), vehicles: String(input.vehicles), roundTrip: input.roundTrip } : {}),
  ...(input.kind === "sampah" ? { kg: String(input.kg) } : {}),
});
const inputOf = (draft: Draft) => carbonExtraSchema.safeParse(
  draft.kind === "makan" ? { kind: "makan", note: draft.note, portions: Number(draft.portions) }
    : draft.kind === "perjalanan" ? { kind: "perjalanan", note: draft.note, vehicle: draft.vehicle, km: Number(draft.km), vehicles: Number(draft.vehicles), roundTrip: draft.roundTrip }
      : { kind: "sampah", note: draft.note, kg: Number(draft.kg) });

/**
 * Kelola, Jejak karbon → "Tambahan acara" (owner, 29 Dec 2026: "Panitia mengisi untuk semua"): the extra meals, trips and
 * waste the panitia write down for the whole event. One list, one button, one sheet; tapping an entry changes or removes it.
 * `initialSheet` (previews): the sheet already open on that kind.
 */
export function CarbonExtras({ initial, canEdit, initialSheet }: { initial: CarbonExtraBoard; canEdit: boolean; initialSheet?: CarbonExtraKind }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const titleId = useId();
  const [board, setBoard] = useState(initial);
  const [open, setOpen] = useState(!!initialSheet);
  const [target, setTarget] = useState<CarbonExtraRow | null>(null);
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, kind: initialSheet ?? "makan" });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  const editable = canEdit && board.storage === "ok";
  const total = board.rows.reduce((sum, row) => sum + extraKg(row.input), 0);
  const parsed = inputOf(draft);
  const wrong = new Set(parsed.success ? [] : parsed.error.issues.map(issue => String(issue.path[0])));
  const bad = (field: "portions" | "km" | "vehicles" | "kg") => (tried && wrong.has(field) ? t(`panitia.karbon.err.${field}`) : undefined);
  const edit = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));

  const show = (row: CarbonExtraRow | null) => {
    setTarget(row);
    setDraft(row ? draftOf(row.input) : EMPTY);
    setTried(false);
    setError("");
    setOpen(true);
  };

  async function send(what: "save" | "remove") {
    if (busy) return;
    if (what === "save" && !parsed.success) { setTried(true); return; }
    setBusy(what);
    setError("");
    try {
      const { data } = await mwRequest<CarbonExtraBoard>(mainWamApi.carbonExtras, what === "remove"
        ? { method: "DELETE", json: { id: target?.id } }
        : { method: target ? "PUT" : "POST", json: { id: target?.id, input: parsed.data } });
      setBoard(data);
      setOpen(false);
      toast.show({ text: t(what === "remove" ? "panitia.karbon.removed" : "panitia.karbon.saved"), tone: "success" });
    } catch (problem) { setError(failText(problem)); } finally { setBusy(null); setAsking(false); }
  }

  const amount = ({ input }: CarbonExtraRow) => input.kind === "makan" ? t("panitia.karbon.row.makan", { n: number(lang, input.portions) })
    : input.kind === "sampah" ? `${decimal(input.kg)} ${t("panitia.karbon.unit.kg")}`
      : [t("panitia.karbon.row.perjalanan", { n: number(lang, input.vehicles), vehicle: lang === "id" ? t(`panitia.karbon.vehicle.${input.vehicle}`).toLowerCase() : t(`panitia.karbon.vehicle.${input.vehicle}`), km: decimal(input.km) }), input.roundTrip ? t("panitia.karbon.row.roundTrip") : ""].filter(Boolean).join(", ");
  const decimal = (value: number) => number(lang, value, Number.isInteger(value) ? 0 : 1);
  const written = (row: CarbonExtraRow) => [row.byName, row.at ? `${shortDateOfInstant(lang, new Date(row.at))} ${clock(lang, wibTime(row.at))}` : ""].filter(Boolean).join(", ");

  return <ScreenSection>
    <div className={karbon.section} role="group" aria-labelledby={titleId}>
      <div>
        <h2 id={titleId} className={karbon.sectionTitle}>{t("panitia.karbon.title")}</h2>
        <p className={karbon.formNote}>{t("panitia.karbon.lead")}</p>
      </div>
      {board.storage !== "ok"
        ? <Banner tone="warning">{t(board.storage === "waiting" ? "panitia.karbon.waiting" : "panitia.karbon.error")}</Banner>
        : board.rows.length === 0
          ? <p className={karbon.formNote}>{t("panitia.karbon.empty")}</p>
          : <>
            <p className={karbon.compare}><b>{t("panitia.karbon.total", { kg: `${kgText(total, lang)} CO₂e`, people: number(lang, board.people) })}</b></p>
            <List as="ul" label={t("panitia.karbon.title")}>
              {board.rows.map(row => <li key={row.id}>
                <ListRow leading={<SourceIcon of={row.input.kind} icon={row.input.kind === "perjalanan" ? VEHICLE_ICON[row.input.vehicle] : row.input.kind === "makan" ? Utensils : undefined} />}
                  title={row.input.note || t(`panitia.karbon.kind.${row.input.kind}`)} sub={<>{amount(row)}<br />{written(row)}</>}
                  value={<b className={karbon.kg}>{kgText(extraKg(row.input), lang)}</b>} {...(editable ? { onClick: () => show(row), "aria-haspopup": "dialog" as const } : {})} />
              </li>)}
            </List>
          </>}
      {editable && <Button block variant="tonal" icon={<Plus />} onClick={() => show(null)}>{t("panitia.karbon.add")}</Button>}
    </div>

    <Sheet open={open} onClose={() => setOpen(false)} locked={!!busy} title={t(target ? "panitia.karbon.sheet.edit" : "panitia.karbon.sheet.new")}
      footer={<Button block icon={<Check />} loading={busy === "save"} loadingLabel={t("panitia.karbon.saving")} onClick={() => send("save")}>{t("panitia.karbon.save")}</Button>}>
      <div className={karbon.sheetBody}>
        <Segmented label={t("panitia.karbon.kind")} value={draft.kind} onChange={kind => { edit({ kind }); setTried(false); }} options={EXTRA_KINDS.map(kind => ({ value: kind, label: t(`panitia.karbon.kind.${kind}`) }))} />
        <p className={karbon.formNote}>{t(`panitia.karbon.hint.${draft.kind}`)}</p>
        {draft.kind === "makan" && <TextField label={t("panitia.karbon.portions")} suffix={t("panitia.karbon.unit.portions")} type="number" inputMode="numeric" min={1} max={EXTRA_LIMIT.portions} placeholder="0" value={draft.portions} error={bad("portions")} onChange={event => edit({ portions: event.target.value })} />}
        {draft.kind === "perjalanan" && <>
          <div className={karbon.sheetGroup}>
            <span className={karbon.sheetLabel}>{t("panitia.karbon.vehicle")}</span>
            <Segmented label={t("panitia.karbon.vehicle")} value={draft.vehicle} onChange={vehicle => edit({ vehicle })} options={EXTRA_VEHICLES.map(vehicle => ({ value: vehicle, label: t(`panitia.karbon.vehicle.${vehicle}`) }))} />
          </div>
          <TextField label={t("panitia.karbon.km")} suffix={t("panitia.karbon.unit.km")} type="number" inputMode="decimal" step="any" min={0} max={EXTRA_LIMIT.km} placeholder="0" value={draft.km} error={bad("km")} onChange={event => edit({ km: event.target.value })} />
          <SwitchRow title={t("panitia.karbon.roundTrip")} checked={draft.roundTrip} onChange={roundTrip => edit({ roundTrip })} />
          <TextField label={t("panitia.karbon.vehicles")} suffix={t("panitia.karbon.unit.vehicles")} type="number" inputMode="numeric" min={1} max={EXTRA_LIMIT.vehicles} value={draft.vehicles} error={bad("vehicles")} onChange={event => edit({ vehicles: event.target.value })} />
        </>}
        {draft.kind === "sampah" && <TextField label={t("panitia.karbon.kg")} suffix={t("panitia.karbon.unit.kg")} type="number" inputMode="decimal" step="any" min={0} max={EXTRA_LIMIT.wasteKg} placeholder="0" value={draft.kg} error={bad("kg")} onChange={event => edit({ kg: event.target.value })} />}
        <TextField label={t("panitia.karbon.note")} optional maxLength={EXTRA_LIMIT.note} placeholder={t(`panitia.karbon.note.${draft.kind}`)} value={draft.note} onChange={event => edit({ note: event.target.value })} />
        <p className={karbon.compare} aria-live="polite"><span>{t("panitia.karbon.estimate")}: <b>{kgText(parsed.success ? extraKg(parsed.data) : 0, lang)} CO₂e</b></span></p>
        {error && <p className={karbon.saveError} role="alert">{error}</p>}
        {target && <Button variant="text" icon={<Trash2 />} disabled={!!busy} onClick={() => setAsking(true)}>{t("panitia.karbon.remove")}</Button>}
      </div>
    </Sheet>
    <ConfirmDialog open={asking} onCancel={() => setAsking(false)} onConfirm={() => send("remove")} tone="danger" busy={busy === "remove"} busyLabel={t("panitia.karbon.removing")}
      title={t("panitia.karbon.confirm.title")} body={t("panitia.karbon.confirm.text")} confirmLabel={t("panitia.karbon.remove")} />
  </ScreenSection>;
}
