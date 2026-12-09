"use client";

import { useRef, useState } from "react";
import { Check, FlaskConical, Minus, Square, X } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButton } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { readProof, type ProofContext } from "@/components/wellbeing/read-proof";
import { PROOF_FIELDS, compareProof, proofFieldLabels, proofScore, type FieldVerdict, type ProofField, type ProofVerdicts } from "@/lib/ai/bukti";
import { AI_EFFORTS, aiEffortInfo, providerName, type AiEffort, type AiProviderId, type AiProviderView } from "@/lib/ai/settings";
import { AI_PROOF_TEST_API } from "@/lib/routes";
import type { ProofTestFilter, ProofTestItem, ProofTestRun } from "@/lib/server/ai/uji-bukti";
import base from "./home-style.module.css";
import css from "./ai-settings.module.css";

type OldRead = { values: Partial<Record<ProofField, unknown>>; verdicts: ProofVerdicts } | { error: string };
type Row = { item: ProofTestItem; run: ProofTestRun | null; old: OldRead | null; error: string };

const FILTERS: { value: ProofTestFilter; label: string }[] = [
  { value: "semua", label: "Semua" }, { value: "kcal", label: "Kalori" }, { value: "minutes", label: "Durasi" }, { value: "steps", label: "Langkah" },
];
const COUNTS = [10, 20, 30] as const;
const percent = (part: number, whole: number) => whole ? `${Math.round((part / whole) * 100)}%` : "–";

/**
 * Super admin → Asisten AI → Uji baca foto (9 Des 2026): reads the photos of activities an admin already
 * checked, with the assistant (and, if asked, with the phone's old Tesseract reader in this browser), and
 * shows how often each field matches what was recorded. Writes nothing.
 */
export function ProofTest({ providers }: { providers: AiProviderView[] }) {
  const [count, setCount] = useState<number>(20);
  const [filter, setFilter] = useState<ProofTestFilter>("semua");
  const [provider, setProvider] = useState<AiProviderId | "">("");
  const [effort, setEffort] = useState<AiEffort | "">("");
  const [withOld, setWithOld] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [context, setContext] = useState<ProofContext | null>(null);
  const [running, setRunning] = useState(false);
  const [onlyMisses, setOnlyMisses] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef(false);

  const done = rows.filter(row => row.run || row.error);
  const aiScore = proofScore(done.map(row => row.run?.verdicts ?? {}));
  const oldScore = proofScore(done.map(row => row.old && "verdicts" in row.old ? row.old.verdicts : {}));
  const fields = PROOF_FIELDS.filter(field => aiScore[field].checked > 0);
  const timed = done.filter(row => row.run?.ok);
  const seconds = timed.length ? (timed.reduce((sum, row) => sum + (row.run?.ms ?? 0), 0) / timed.length / 1000).toFixed(1).replace(".", ",") : "–";
  const missed = (row: Row) => !!row.error || !row.run?.ok || Object.values(row.run.verdicts).some(verdict => verdict !== "cocok");
  const nameOf = (code: unknown) => typeof code === "string" ? context?.sports.find(item => item.code === code)?.name ?? context?.daily.find(item => item.code === code)?.name ?? code : null;

  async function readOld(run: ProofTestRun, item: ProofTestItem, ctx: ProofContext): Promise<OldRead> {
    try {
      const { readPhotoText } = await import("@/components/wellbeing/ocr");
      const texts = [];
      for (const address of run.photos.slice(0, 3)) {
        const response = await fetch(address);
        if (!response.ok) throw new Error("photo");
        texts.push(await readPhotoText(await response.blob()));
      }
      const reading = readProof(texts.join("\n"), ctx);
      return { values: reading, verdicts: compareProof(reading, item.truth) };
    } catch { return { error: "Pembaca lama tidak bisa membuka foto ini di peramban." }; }
  }

  async function start() {
    stop.current = false; setRunning(true); setError(""); setRows([]);
    try {
      const sample = await adminRequest<{ items: ProofTestItem[]; context: ProofContext }>(AI_PROOF_TEST_API, { method: "POST", body: JSON.stringify({ action: "sample", count, filter }) });
      const items = sample.data?.items ?? [], ctx = sample.data?.context ?? null;
      setContext(ctx);
      setRows(items.map(item => ({ item, run: null, old: null, error: "" })));
      if (!items.length) setError(sample.message);
      for (const [index, item] of items.entries()) {
        if (stop.current) break;
        let patch: Partial<Row>;
        try {
          const result = await adminRequest<ProofTestRun>(AI_PROOF_TEST_API, { method: "POST", body: JSON.stringify({ action: "run", id: item.id, ...(provider ? { provider } : {}), ...(effort ? { effort } : {}) }) });
          const run = result.data ?? null;
          patch = { run, old: run && withOld && ctx ? await readOld(run, item, ctx) : null };
        } catch (err) { patch = { error: errorMessage(err) }; }
        setRows(current => current.map((row, at) => at === index ? { ...row, ...patch } : row));
      }
    } catch (err) { setError(errorMessage(err)); }
    finally { setRunning(false); }
  }

  const shown = onlyMisses ? rows.filter(row => (row.run || row.error) && missed(row)) : rows;
  return <Card title="Uji baca foto bukti WLM" id="ai-proof-test">
    <p className={base.lead}>Membaca foto aktivitas yang sudah diperiksa admin, lalu membandingkan hasilnya dengan angka yang tercatat. Foto dikirim ke penyedia AI yang dipilih. Tidak ada data yang diubah.</p>
    {!providers.length && <Notice tone="warning">Uji butuh satu penyedia yang siap: simpan kunci dan model di atas dulu.</Notice>}
    <div className={css.testControls}>
      <label className={base.field}><span>Jumlah</span>
        <select value={count} onChange={event => setCount(Number(event.target.value))} disabled={running}>{COUNTS.map(value => <option key={value} value={value}>{value} aktivitas</option>)}</select>
      </label>
      <label className={base.field}><span>Jenis</span>
        <select value={filter} onChange={event => setFilter(event.target.value as ProofTestFilter)} disabled={running}>{FILTERS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
      </label>
      <label className={base.field}><span>Penyedia</span>
        <select value={provider} onChange={event => setProvider(event.target.value as AiProviderId | "")} disabled={running}>
          <option value="">Yang aktif + cadangan</option>
          {providers.map(item => <option key={item.provider} value={item.provider}>{providerName(item)} · {item.model}</option>)}
        </select>
      </label>
      <label className={base.field}><span>Effort</span>
        <select value={effort} onChange={event => setEffort(event.target.value as AiEffort | "")} disabled={running}>
          <option value="">Ikut penyedia</option>
          {AI_EFFORTS.map(value => <option key={value} value={value}>{aiEffortInfo[value].label}</option>)}
        </select>
      </label>
    </div>
    <label className={css.check}><input type="checkbox" checked={withOld} onChange={event => setWithOld(event.target.checked)} disabled={running} /> Bandingkan dengan pembaca lama (Tesseract di HP, dijalankan di peramban ini)</label>
    <div className={base.actions}>
      {running
        ? <ConsoleButton icon={<Square size={16} />} onClick={() => { stop.current = true; }}>Berhenti</ConsoleButton>
        : <ConsoleButton variant="primary" icon={<FlaskConical size={16} />} onClick={() => void start()} disabled={!providers.length}>Mulai uji</ConsoleButton>}
      {rows.length > 0 && <span role="status" className={base.unsaved}>{running ? `Membaca ${Math.min(done.length + 1, rows.length)} dari ${rows.length}...` : `${done.length} dari ${rows.length} selesai.`}</span>}
    </div>
    {error && <Notice tone="error">{error}</Notice>}

    {done.length > 0 && <>
      <table className={css.scoreTable}>
        <caption>Cocok dengan yang tercatat</caption>
        <thead><tr><th scope="col">Kolom</th><th scope="col">Asisten AI</th>{withOld && <th scope="col">Pembaca lama</th>}</tr></thead>
        <tbody>{fields.map(field => <tr key={field}>
          <th scope="row">{proofFieldLabels[field]}</th>
          <td><strong>{percent(aiScore[field].matched, aiScore[field].checked)}</strong> <small>{aiScore[field].matched}/{aiScore[field].checked}</small></td>
          {withOld && <td>{percent(oldScore[field].matched, oldScore[field].checked)} <small>{oldScore[field].matched}/{oldScore[field].checked}</small></td>}
        </tr>)}</tbody>
      </table>
      <p className={css.help}>Rata-rata {seconds} dtk per aktivitas · dibaca ulang lebih teliti: {done.filter(row => row.run?.secondLook).length} · gagal dibaca: {done.filter(row => row.error || !row.run?.ok).length}</p>
      <label className={css.check}><input type="checkbox" checked={onlyMisses} onChange={event => setOnlyMisses(event.target.checked)} /> Hanya yang meleset</label>
    </>}

    {shown.length > 0 && <ol className={css.testList}>{shown.map(row => <li key={row.item.id} className={css.testRow}>
      {row.run?.photos[0]
        ? <a href={row.run.photos[0]} target="_blank" rel="noreferrer" className={css.thumb}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed R2 address */}
          <img src={row.run.photos[0]} alt={`Foto bukti ${row.item.typeName}`} loading="lazy" />
        </a>
        : <span className={css.thumb} aria-hidden="true" />}
      <div className={css.testBody}>
        <strong>{row.item.typeName}</strong> <small>{row.item.truth.date}{row.run?.provider ? ` · ${row.run.model}${row.run.secondLook ? " · dibaca ulang" : ""}` : ""}</small>
        {!row.run && !row.error && <p className={css.help}>Menunggu...</p>}
        {(row.error || (row.run && !row.run.ok)) && <p className={css.fieldError}>{row.error || row.run?.reason}</p>}
        {row.run?.ok && <dl className={css.fieldsRead}>{PROOF_FIELDS.filter(field => row.run!.verdicts[field]).map(field => {
          const truth = row.item.truth[field], read = row.run!.reading?.[field], old = row.old && "values" in row.old ? row.old.values[field] : undefined;
          return <div key={field}>
            <dt>{proofFieldLabels[field]}</dt>
            <dd><Verdict verdict={row.run!.verdicts[field]!} /> {show(field === "code" ? nameOf(read) : read)} <small>tercatat {show(field === "code" ? row.item.typeName : truth)}</small>
              {row.run!.reading?.quotes[field] && <small className={css.quote}>“{row.run!.reading.quotes[field]}”</small>}
              {row.old && "values" in row.old && <small> · lama: {show(field === "code" ? nameOf(old) : old)}</small>}
            </dd>
          </div>;
        })}</dl>}
        {row.old && "error" in row.old && <p className={css.help}>{row.old.error}</p>}
      </div>
    </li>)}</ol>}
  </Card>;
}

const show = (value: unknown) => value === null || value === undefined || value === "" ? "kosong" : typeof value === "number" ? value.toLocaleString("id-ID") : String(value);

function Verdict({ verdict }: { verdict: FieldVerdict }) {
  if (verdict === "cocok") return <span className={css.ok} title="Cocok"><Check size={14} aria-label="Cocok" /></span>;
  if (verdict === "beda") return <span className={css.bad} title="Beda"><X size={14} aria-label="Beda" /></span>;
  return <span className={css.empty} title="Kosong"><Minus size={14} aria-label="Tidak terbaca" /></span>;
}
