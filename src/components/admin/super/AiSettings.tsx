"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, MoreHorizontal, PlugZap, RefreshCw, Save, Trash2 } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButton, Pill, buttonClass, type ConsoleTone } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import {
  AI_EFFORTS, AI_MIGRATION, activeOf, aiEffortInfo, aiProviderInfo, baseUrlProblem, isUsable, normalBaseUrl, providerName,
  type AiEffort, type AiProviderView, type AiSettingsView,
} from "@/lib/ai/settings";
import { AI_MODELS_API, AI_SETTINGS_API, AI_TEST_API } from "@/lib/routes";
import base from "./home-style.module.css";
import css from "./ai-settings.module.css";
import { ProofTest } from "./ProofTest";

type Draft = { model: string; effort: AiEffort; baseUrl: string; label: string };
const draftOf = (view: AiProviderView): Draft => ({ model: view.model, effort: view.effort, baseUrl: view.baseUrl, label: view.label });
const when = (at: string) => new Date(at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Where a provider stands, in the words and colour of its pill. */
function standing(view: AiProviderView, isActive: boolean): { label: string; tone: ConsoleTone } {
  if (!view.enabled) return { label: "Mati", tone: "neutral" };
  if (view.keyBroken) return { label: "Masukkan ulang kunci", tone: "bad" };
  if (!view.hasKey) return { label: "Belum ada kunci", tone: "warn" };
  if (!view.model) return { label: "Belum pilih model", tone: "warn" };
  if (view.provider === "compatible" && !view.baseUrl) return { label: "Belum ada alamat API", tone: "warn" };
  return isActive ? { label: "Aktif", tone: "ok" } : { label: "Cadangan", tone: "blue" };
}

/**
 * Super admin → Asisten AI (9 Des 2026, docs/rancangan-asisten-ai.md): one card per AI provider with its
 * key (write-only; only the last 4 characters come back), model, effort, switch and test, in the order
 * the assistant tries them. The order and the switch save at once; the rest with the card's Simpan.
 */
export function AiSettings({ initial }: { initial: AiSettingsView }) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [moving, setMoving] = useState(false);
  const active = activeOf(settings);
  const fallbacks = settings.providers.filter(view => isUsable(view) && view.provider !== active?.provider);

  async function move(index: number, by: -1 | 1) {
    if (moving) return;
    const order = settings.providers.map(view => view.provider);
    const [item] = order.splice(index, 1);
    order.splice(index + by, 0, item);
    const before = settings;
    setSettings({ ...settings, providers: order.map(provider => settings.providers.find(view => view.provider === provider)!) });
    setMoving(true); setError(""); setMessage("");
    try {
      const result = await adminRequest<AiSettingsView>(AI_SETTINGS_API, { method: "PUT", body: JSON.stringify({ order }) });
      setSettings(result.data ?? before); setMessage(result.message);
    } catch (err) { setSettings(before); setError(errorMessage(err)); }
    finally { setMoving(false); }
  }

  return <div className={css.page}>
    {!settings.migrated && <Notice tone="warning">Asisten AI menunggu migrasi <code>{AI_MIGRATION}</code>. Sampai itu, kunci belum bisa disimpan.</Notice>}
    <Card title="Yang dipakai sekarang" id="ai-now">
      {active
        ? <p className={css.now}><strong>{providerName(active)}</strong> · {active.model} · {aiEffortInfo[active.effort].label}
          {fallbacks.length > 0 && <span className={css.nowRest}>Cadangan: {fallbacks.map(providerName).join(", ")}</span>}</p>
        : <p className={css.now}>Belum ada penyedia yang siap. Isi kunci API dan model salah satu penyedia, lalu simpan.</p>}
      <p className={base.lead}>Asisten memakai penyedia paling atas yang siap. Bila gagal (kuota habis, server bermasalah), asisten mencoba yang di bawahnya. Kunci disimpan terenkripsi dan tidak pernah ditampilkan lagi; yang terlihat hanya 4 karakter terakhir.</p>
    </Card>
    {error && <Notice tone="error">{error}</Notice>}
    {message && <p role="status" className={base.status}>{message}</p>}
    <ol className={css.list} aria-label="Penyedia AI, urutan dipakai">
      {settings.providers.map((view, index) => <li key={view.provider}>
        <ProviderCard view={view} index={index} count={settings.providers.length} isActive={active?.provider === view.provider} migrated={settings.migrated} moving={moving}
          onMove={by => void move(index, by)} onSettings={next => { setSettings(next); setMessage(""); setError(""); }} />
      </li>)}
    </ol>
    {settings.migrated && <ProofTest providers={settings.providers.filter(isUsable)} />}
  </div>;
}

function ProviderCard({ view, index, count, isActive, migrated, moving, onMove, onSettings }: {
  view: AiProviderView; index: number; count: number; isActive: boolean; migrated: boolean; moving: boolean;
  onMove: (by: -1 | 1) => void; onSettings: (settings: AiSettingsView) => void;
}) {
  const id = useId();
  const info = aiProviderInfo[view.provider];
  const name = providerName(view);
  const [draft, setDraft] = useState(() => draftOf(view));
  const [editingKey, setEditingKey] = useState(!view.hasKey || view.keyBroken);
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<string[] | null>(null);
  const [modelsNote, setModelsNote] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "switch" | "models" | "test" | "clear">("");
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const saved = draftOf(view);
  const keyChanged = editingKey && key.trim() !== "";
  const dirty = keyChanged || draft.model.trim() !== saved.model || draft.effort !== saved.effort
    || (view.provider === "compatible" && (normalBaseUrl(draft.baseUrl) !== saved.baseUrl || draft.label.trim() !== saved.label));
  const urlProblem = view.provider === "compatible" && draft.baseUrl.trim() ? baseUrlProblem(normalBaseUrl(draft.baseUrl)) : null;
  const keyProblem = keyChanged && (key.trim().length < 8 ? "Kunci API terlalu pendek. Salin utuh dari halaman penyedia." : /\s/.test(key.trim()) ? "Kunci API tidak boleh berisi spasi." : null);
  const problem = urlProblem || keyProblem;
  const pill = standing(view, isActive);
  const canTest = view.hasKey && !view.keyBroken && !!view.model && (view.provider !== "compatible" || !!view.baseUrl);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: Event) => { if (event instanceof KeyboardEvent ? event.key === "Escape" : !menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [menuOpen]);

  async function put(body: Record<string, unknown>, kind: "save" | "switch" | "clear") {
    setBusy(kind); setNote(null);
    try {
      const result = await adminRequest<AiSettingsView>(AI_SETTINGS_API, { method: "PUT", body: JSON.stringify({ provider: view.provider, ...body }) });
      if (!result.data) throw new Error("no data");
      const next = result.data.providers.find(item => item.provider === view.provider)!;
      onSettings(result.data);
      setDraft(draftOf(next)); setKey(""); setShowKey(false); setEditingKey(!next.hasKey || next.keyBroken); setConfirmClear(false);
      setNote({ tone: "ok", text: result.message });
    } catch (err) { setNote({ tone: "bad", text: errorMessage(err) }); }
    finally { setBusy(""); }
  }

  function save() {
    if (!dirty || problem || busy) return;
    const body: Record<string, unknown> = {};
    if (keyChanged) body.key = key.trim();
    if (draft.model.trim() !== saved.model) body.model = draft.model.trim();
    if (draft.effort !== saved.effort) body.effort = draft.effort;
    if (view.provider === "compatible") { body.baseUrl = normalBaseUrl(draft.baseUrl); body.label = draft.label.trim(); }
    void put(body, "save");
  }

  async function loadModels() {
    setBusy("models"); setModelsNote("");
    try {
      const result = await adminRequest<{ models: string[] }>(`${AI_MODELS_API}?provider=${view.provider}`);
      setModels(result.data?.models ?? []); setModelsNote(result.message);
    } catch (err) { setModels(null); setModelsNote(errorMessage(err)); }
    finally { setBusy(""); }
  }

  async function test() {
    setBusy("test"); setNote(null);
    try {
      const result = await adminRequest<{ ok: boolean; note: string; settings: AiSettingsView }>(AI_TEST_API, { method: "POST", body: JSON.stringify({ provider: view.provider }) });
      if (result.data) onSettings(result.data.settings);
    } catch (err) { setNote({ tone: "bad", text: errorMessage(err) }); }
    finally { setBusy(""); }
  }

  const off = !migrated || !!busy;
  return <section className={css.card} data-off={view.enabled ? undefined : ""} aria-labelledby={`${id}-name`}>
    <div className={css.head}>
      <span className={css.order} aria-hidden="true">{index + 1}</span>
      <span className={css.title}><strong id={`${id}-name`}>{name}</strong><small>{info.maker}</small></span>
      {view.enabled && <Pill tone={pill.tone}>{pill.label}</Pill>}
      <span className={css.tools}>
        <button type="button" className={base.iconButton} onClick={() => onMove(-1)} disabled={!migrated || moving || index === 0} aria-label={`Naikkan ${name}`}><ArrowUp size={16} /></button>
        <button type="button" className={base.iconButton} onClick={() => onMove(1)} disabled={!migrated || moving || index === count - 1} aria-label={`Turunkan ${name}`}><ArrowDown size={16} /></button>
        <label className={base.switch}>
          <input type="checkbox" role="switch" checked={view.enabled} disabled={off} onChange={event => void put({ enabled: event.target.checked }, "switch")} aria-label={`${name} dipakai asisten`} />
          <span>{view.enabled ? "Nyala" : "Mati"}</span>
        </label>
        {view.hasKey && <div className={css.menuBox} ref={menuRef}>
          <button type="button" className={base.iconButton} aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Lainnya untuk ${name}`} onClick={() => setMenuOpen(open => !open)} disabled={off}><MoreHorizontal size={16} /></button>
          {menuOpen && <div className={css.menu} role="menu">
            <button type="button" role="menuitem" className={css.menuDanger} onClick={() => { setMenuOpen(false); setConfirmClear(true); }}><Trash2 size={16} /> Hapus kunci</button>
          </div>}
        </div>}
      </span>
    </div>

    {confirmClear && <div className={css.confirm} role="alertdialog" aria-labelledby={`${id}-clear`}>
      <p id={`${id}-clear`}><strong>Hapus kunci {name}?</strong> Asisten tidak bisa memakai {name} sampai kunci baru dimasukkan. Kunci di halaman penyedia tidak ikut terhapus.</p>
      <div className={css.confirmActions}>
        <ConsoleButton onClick={() => setConfirmClear(false)} disabled={!!busy}>Batal</ConsoleButton>
        <button type="button" className={`${buttonClass("primary")} ${css.dangerButton}`} onClick={() => void put({ clearKey: true }, "clear")} disabled={!!busy}><Trash2 size={16} /> {busy === "clear" ? "Menghapus..." : "Hapus kunci"}</button>
      </div>
    </div>}

    <div className={css.fields}>
      {view.provider === "compatible" && <>
        <label className={base.field}>
          <span>Nama penyedia</span>
          <input value={draft.label} maxLength={40} placeholder="OpenRouter" disabled={off} onChange={event => setDraft({ ...draft, label: event.target.value })} />
        </label>
        <label className={base.field}>
          <span>Alamat API</span>
          <input value={draft.baseUrl} maxLength={300} inputMode="url" placeholder="https://openrouter.ai/api/v1" disabled={off} aria-invalid={!!urlProblem} aria-describedby={urlProblem ? `${id}-url` : undefined}
            onChange={event => setDraft({ ...draft, baseUrl: event.target.value })} />
          {urlProblem && <small id={`${id}-url`} className={css.fieldError}>{urlProblem}</small>}
        </label>
      </>}

      <div className={`${base.field} ${css.wide}`}>
        <span id={`${id}-key-label`}>Kunci API</span>
        {view.keyBroken && <Notice tone="warning">Kunci tersimpan tidak bisa dibuka lagi karena rahasia server berganti. Masukkan ulang kuncinya.</Notice>}
        {!editingKey && view.hasKey
          ? <div className={css.keySaved}>
            <code aria-labelledby={`${id}-key-label`}>••••{view.keyHint}</code>
            <ConsoleButton onClick={() => setEditingKey(true)} disabled={off}>Ganti kunci</ConsoleButton>
          </div>
          : <div className={css.keyEdit}>
            <span className={css.keyInput}>
              <input type={showKey ? "text" : "password"} value={key} autoComplete="off" spellCheck={false} placeholder={info.keyPlaceholder} disabled={off}
                aria-labelledby={`${id}-key-label`} aria-invalid={!!keyProblem} aria-describedby={keyProblem ? `${id}-key-error` : `${id}-key-help`}
                onChange={event => setKey(event.target.value)} />
              <button type="button" className={css.reveal} onClick={() => setShowKey(shown => !shown)} aria-label={showKey ? "Sembunyikan kunci" : "Tampilkan kunci"} aria-pressed={showKey} disabled={off}>
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
            {view.hasKey && !view.keyBroken && <ConsoleButton onClick={() => { setEditingKey(false); setKey(""); }} disabled={off}>Batal</ConsoleButton>}
          </div>}
        {keyProblem
          ? <small id={`${id}-key-error`} className={css.fieldError}>{keyProblem}</small>
          : (editingKey || !view.hasKey) && <small id={`${id}-key-help`} className={css.help}>
            {info.keyUrl ? <>Ambil kunci di <a href={info.keyUrl} target="_blank" rel="noreferrer">{info.keyPlace} <ExternalLink size={12} aria-hidden="true" /></a>. </> : "Ambil kunci dari halaman penyedia itu. "}
            Setelah disimpan, kunci tidak ditampilkan lagi.
          </small>}
      </div>

      <div className={`${base.field} ${css.wide}`}>
        <label htmlFor={`${id}-model`}>Model</label>
        <div className={css.modelRow}>
          <input id={`${id}-model`} value={draft.model} maxLength={120} list={models ? `${id}-models` : undefined} spellCheck={false} autoComplete="off"
            placeholder={models?.length ? "Pilih atau ketik nama model" : "Ketik nama model, atau muat daftarnya"} disabled={off} aria-describedby={`${id}-model-help`}
            onChange={event => setDraft({ ...draft, model: event.target.value })} />
          <ConsoleButton icon={<RefreshCw size={16} className={busy === "models" ? css.spin : undefined} />} onClick={() => void loadModels()} disabled={off || !view.hasKey || view.keyBroken}>
            {busy === "models" ? "Memuat..." : "Muat daftar"}
          </ConsoleButton>
        </div>
        {models && <datalist id={`${id}-models`}>{models.map(model => <option key={model} value={model} />)}</datalist>}
        <small id={`${id}-model-help`} className={css.help}>
          {modelsNote || (view.hasKey ? "Daftar diambil langsung dari penyedia memakai kunci tersimpan." : "Simpan kunci dulu untuk memuat daftar model.")}
        </small>
      </div>

      <fieldset className={`${css.effort} ${css.wide}`} disabled={off}>
        <legend>Effort</legend>
        <div className={css.chips}>
          {AI_EFFORTS.map(effort => <label key={effort} className={css.chip}>
            <input type="radio" name={`${id}-effort`} value={effort} checked={draft.effort === effort} onChange={() => setDraft({ ...draft, effort })} />
            <span>{aiEffortInfo[effort].label}</span>
          </label>)}
        </div>
        <small className={css.help}>{aiEffortInfo[draft.effort].hint}</small>
      </fieldset>
    </div>

    {view.test && <p className={view.test.ok ? css.testOk : css.testBad}>
      {view.test.ok ? "Tes berhasil" : "Tes gagal"}: {view.test.note} <span className={css.testWhen}>· {when(view.test.at)}</span>
    </p>}
    {note && <p role={note.tone === "bad" ? "alert" : "status"} className={note.tone === "ok" ? css.noteOk : css.noteBad}>{note.text}</p>}

    <div className={css.actions}>
      <ConsoleButton icon={<PlugZap size={16} />} onClick={() => void test()} disabled={off || !canTest || dirty} title={dirty ? "Simpan perubahan dulu" : !canTest ? "Lengkapi kunci dan model dulu" : undefined}>
        {busy === "test" ? "Menguji..." : "Tes"}
      </ConsoleButton>
      {dirty && <span className={base.unsaved}>Ada perubahan yang belum disimpan.</span>}
      <ConsoleButton variant="primary" icon={<Save size={16} />} className={css.save} onClick={save} disabled={off || !dirty || !!problem}>
        {busy === "save" ? "Menyimpan..." : "Simpan"}
      </ConsoleButton>
    </div>
  </section>;
}
