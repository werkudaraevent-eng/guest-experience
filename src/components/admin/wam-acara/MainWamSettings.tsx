"use client";

import { useId, useMemo, useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButton, PageHeader, type Crumb } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { APP_HIDDEN_NOTE, appHidden, moduleInfo } from "@/lib/main-wam/modules";
import {
  MAIN_WAM_MODES, MAIN_WAM_MODULES, mainWamModeLabels,
  type MainWamMode, type MainWamSettings as Settings, type ModuleSwitches,
} from "@/lib/main-wam/types";
import { mainWamAdminApi } from "@/lib/routes";
import type { Tester } from "@/lib/server/main-wam/settings";
import type { UjiResetState } from "@/lib/main-wam/reset-uji";
import { CommitteeCard, DemoCard, ReplacePraWamCard } from "./DemoCards";
import { ResetUjiCard } from "./ResetUjiCard";
import css from "./main-wam-settings.module.css";

type Message = { tone: "success" | "error"; text: string } | null;
export type PersonOption = { id: string; fullName: string; department: string };
export type FormOption = { slug: string; name: string };

// One short line per mode (owner, 24 Dec 2026: Admin was too wordy).
const modeHints: Record<MainWamMode, string> = {
  pra: "Semua orang di Pra WAM. Hanya penguji yang bisa membuka WAM 2026.",
  uji: "Penguji masuk WAM 2026, yang lain tetap di Pra WAM.",
  semua: "Semua orang masuk WAM 2026.",
};
async function save(body: unknown): Promise<{ settings: Settings; message: string }> {
  const result = await adminRequest<Settings>(mainWamAdminApi.settings, { method: "PUT", body: JSON.stringify(body) });
  return { settings: result.data!, message: result.message };
}

/**
 * Admin WAM 2026 → Pengaturan (fondasi): mode acara (who sees Main WAM, where /wam goes),
 * the penguji list and the modules on or off. The theme card is gone (owner, 24 Dec 2026: one fixed
 * theme, the card was unused). Every change is saved on its own.
 */
export function MainWamSettings({ initial, testers: firstTesters, testersMigrated, people, forms, crumbs = [], title = "Pengaturan", hidden = false, testReset = null }: {
  initial: Settings; testers: Tester[]; testersMigrated: boolean; people: PersonOption[]; forms: FormOption[]; storage: boolean; crumbs?: readonly Crumb[]; title?: string;
  /** Main WAM hidden from Journey by the super admin (20 Nov 2026): said here, so the WAM team knows what it means. */
  hidden?: boolean;
  /** What Reset hasil uji would clear; null when it could not be counted. */
  testReset?: UjiResetState | null;
}) {
  const id = useId();
  const [settings, setSettings] = useState(initial);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const locked = !settings.migrated || busy !== null;

  async function run(what: string, action: () => Promise<string>) {
    setBusy(what); setMessage(null);
    try { setMessage({ tone: "success", text: await action() }); }
    catch (problem) { setMessage({ tone: "error", text: errorMessage(problem) }); }
    finally { setBusy(null); }
  }
  const apply = (body: unknown) => async () => { const { settings: next, message: text } = await save(body); setSettings(next); return text; };

  return <div className="stack">
    <PageHeader crumbs={crumbs} title={title} subtitle="Siapa yang bisa membuka WAM 2026, penguji, dan modul." />
    {hidden && <Notice tone="info"><strong>WAM 2026 tersembunyi di aplikasi</strong> sampai super admin menampilkannya (Super admin → Halaman utama). Selama itu /wam selalu membuka Pra WAM, dan notifikasi WAM 2026 hanya sampai ke penguji (daftar di bawah dan Panitia WAM). Admin ini tetap terbuka, dan mode acara tetap berlaku untuk tautan langsung /wam/acara.</Notice>}
    {!settings.migrated && <Notice tone="warning">Pengaturan WAM 2026 menunggu pembaruan sistem. Sampai saat itu WAM 2026 tersembunyi untuk semua orang dan pengaturan belum bisa disimpan. Hubungi tim CoE.</Notice>}
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
    <div className={css.grid}>
      <ModeCard key={`${id}-mode-${settings.mode}`} id={`${id}-mode`} mode={settings.mode} locked={locked} busy={busy === "mode"} onSave={mode => run("mode", apply({ mode }))} />
      <ReplacePraWamCard id={`${id}-replace`} mode={settings.mode} enabled={settings.moduleConfig.replacePraWam === true} hidden={hidden} locked={locked} busy={busy === "replace"}
        onActivate={() => run("replace", apply({ mode: "semua", moduleConfig: { replacePraWam: true } }))}
        onDeactivate={() => run("replace", apply({ moduleConfig: { replacePraWam: false } }))} />
      <DemoCard id={`${id}-demo`} enabled={settings.moduleConfig.demo} locked={locked} busy={busy === "demo"} onSave={demo => run("demo", apply({ moduleConfig: { demo } }))} />
      <TestersCard id={`${id}-penguji`} initial={firstTesters} migrated={testersMigrated && settings.migrated} people={people} onMessage={setMessage} />
      <ResetUjiCard id={`${id}-reset`} mode={settings.mode} initial={testReset} />
      <CommitteeCard id={`${id}-panitia`} />
      <ModulesCard id={`${id}-modul`} settings={settings} forms={forms} locked={locked} busy={busy === "modul"}
        onSave={(modules, formSlug) => run("modul", apply({ modules, moduleConfig: { survei: { formSlug } } }))} />
    </div>
  </div>;
}

function ModeCard({ id, mode, locked, busy, onSave }: { id: string; mode: MainWamMode; locked: boolean; busy: boolean; onSave: (mode: MainWamMode) => void }) {
  const [choice, setChoice] = useState(mode);
  const [confirming, setConfirming] = useState(false);
  const submit = () => { if (choice === "semua" && !confirming) { setConfirming(true); return; } setConfirming(false); onSave(choice); };
  return <Card title="Mode acara" id={id}>
    <fieldset className={css.modes} disabled={locked}>
      <legend className="sr-only">Mode acara</legend>
      {MAIN_WAM_MODES.map(value => <label key={value} className={css.mode}>
        <input type="radio" name={`${id}-mode`} value={value} checked={choice === value} onChange={() => { setChoice(value); setConfirming(false); }} />
        <strong>{mainWamModeLabels[value]}{value === "pra" && " (bawaan)"}{mode === value && <span className={css.inUse}>Dipakai sekarang</span>}</strong>
        <small>{modeHints[value]}</small>
      </label>)}
    </fieldset>
    {confirming && <Notice tone="warning" role="alert">Semua orang yang membuka /wam akan masuk WAM 2026, dan notifikasi WAM 2026 sampai ke semua orang. Lanjutkan?</Notice>}
    <div className={css.actions}>
      <ConsoleButton variant="primary" disabled={locked || choice === mode} onClick={submit}>{busy ? "Menyimpan" : confirming ? "Ya, buka untuk semua" : "Pakai mode ini"}</ConsoleButton>
      {confirming && <ConsoleButton onClick={() => setConfirming(false)}>Batal</ConsoleButton>}
    </div>
  </Card>;
}

function TestersCard({ id, initial, migrated, people, onMessage }: { id: string; initial: Tester[]; migrated: boolean; people: PersonOption[]; onMessage: (message: Message) => void }) {
  const [testers, setTesters] = useState(initial);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const listed = useMemo(() => new Set(testers.map(tester => tester.employeeId)), [testers]);
  const options = useMemo(() => people.filter(person => !listed.has(person.id)).map(person => ({ ...person, label: `${person.fullName} · ${person.department || "Tanpa departemen"}` })), [people, listed]);
  const picked = options.find(option => option.label === typed);
  async function act(request: () => Promise<{ data?: { testers: Tester[] }; message: string }>) {
    setBusy(true); onMessage(null);
    try { const result = await request(); if (result.data) setTesters(result.data.testers); setTyped(""); onMessage({ tone: "success", text: result.message }); }
    catch (problem) { onMessage({ tone: "error", text: errorMessage(problem) }); }
    finally { setBusy(false); }
  }
  return <Card title="Penguji" id={id}>
    <p className={css.note}>Panitia WAM selalu menjadi penguji. Tambahkan orang lain yang ikut mencoba WAM 2026; panitia dan admin Pra WAM tidak otomatis ikut.</p>
    {testers.length ? <ul className={css.rows} aria-label="Daftar penguji">
      {testers.map(tester => <li key={tester.employeeId} className={css.row}>
        <span className={css.rowText}><span>{tester.fullName}</span><span>{tester.department || "Tanpa departemen"}</span></span>
        <ConsoleButton disabled={busy || !migrated} icon={<Trash2 size={16} aria-hidden />} aria-label={`Hapus ${tester.fullName} dari penguji`}
          onClick={() => void act(() => adminRequest<{ testers: Tester[] }>(mainWamAdminApi.tester(tester.employeeId), { method: "DELETE" }))}>Hapus</ConsoleButton>
      </li>)}
    </ul> : <p className={css.note}>Belum ada penguji tambahan.</p>}
    <div className={css.pick}>
      <div className="field">
        <label htmlFor={`${id}-cari`}>Tambah penguji</label>
        <input id={`${id}-cari`} className="input" list={`${id}-orang`} value={typed} placeholder="Ketik nama karyawan" autoComplete="off" disabled={busy || !migrated} onChange={change => setTyped(change.target.value)} />
        <datalist id={`${id}-orang`}>{options.map(option => <option key={option.id} value={option.label} />)}</datalist>
      </div>
      <ConsoleButton variant="primary" icon={<UserPlus size={16} aria-hidden />} disabled={busy || !migrated || !picked}
        onClick={() => picked && void act(() => adminRequest<{ testers: Tester[] }>(mainWamAdminApi.testers, { method: "POST", body: JSON.stringify({ employeeId: picked.id }) }))}>{busy ? "Menyimpan" : "Tambah"}</ConsoleButton>
    </div>
  </Card>;
}

function ModulesCard({ id, settings, forms, locked, busy, onSave }: { id: string; settings: Settings; forms: FormOption[]; locked: boolean; busy: boolean; onSave: (modules: ModuleSwitches, formSlug: string | null) => void }) {
  const [modules, setModules] = useState(settings.modules);
  const [formSlug, setFormSlug] = useState(settings.moduleConfig.survei.formSlug);
  const changed = JSON.stringify(modules) !== JSON.stringify(settings.modules) || formSlug !== settings.moduleConfig.survei.formSlug;
  return <Card title="Modul" id={id}>
    <p className={css.note}>Modul yang mati tidak tampil di aplikasi.</p>
    <ul className={css.rows}>
      {MAIN_WAM_MODULES.filter(key => key !== "silent" && key !== "absen" && key !== "voting").map(key => <li key={key} className={css.row}>
        <span className={css.rowText}><span>{moduleInfo[key].label}</span><span>{moduleInfo[key].hint}</span>{moduleInfo[key].note && <span>{moduleInfo[key].note}</span>}{appHidden(key) && <span><em>{APP_HIDDEN_NOTE}</em></span>}</span>
        <label className={css.switch}>
          <input type="checkbox" role="switch" checked={modules[key]} disabled={locked} aria-label={moduleInfo[key].label} onChange={change => setModules({ ...modules, [key]: change.target.checked })} />
          <span className={css.track} aria-hidden />
        </label>
      </li>)}
    </ul>
    {modules.survei && <div className="field">
      <label htmlFor={`${id}-survei`}>Kuesioner survei</label>
      <select id={`${id}-survei`} className="select" value={formSlug ?? ""} disabled={locked} onChange={change => setFormSlug(change.target.value || null)}>
        <option value="">Belum dipilih</option>
        {forms.map(form => <option key={form.slug} value={form.slug}>{form.name} (/wam/{form.slug})</option>)}
      </select>
    </div>}
    <div className={css.actions}>
      <ConsoleButton variant={changed ? "primary" : "secondary"} disabled={locked || !changed} onClick={() => onSave(modules, formSlug)}>{busy ? "Menyimpan" : "Simpan modul"}</ConsoleButton>
    </div>
  </Card>;
}
