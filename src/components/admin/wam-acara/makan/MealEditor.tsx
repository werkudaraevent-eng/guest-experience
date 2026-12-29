"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { ConsoleButton } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { moveItem } from "@/lib/main-wam/ceklis/draft";
import { translator } from "@/lib/main-wam/i18n";
import { MEAL_LIMITS, mealProblem, mealTitle, type AffectedPerson, type Meal, type MealGroup, type MealMenuAnswer, type MealOption, type MealsBoard } from "@/lib/main-wam/makan";
import { mainWamAdminApi } from "@/lib/routes";
import { shrink } from "../isi/ChecklistEditor";
import { Field, described, SwitchRow } from "../isi/fields";
import { Sheet, SheetError } from "../isi/Sheet";
import isi from "../isi/isi.module.css";
import css from "./meal-editor.module.css";

/*
 * Admin WAM 2026 → Menu makan → Ubah menu (owner, 29 Dec 2026): one meal's place, hours, note, questions and dishes.
 * What is taken off stays listed under it and can come back. When a change would make people choose again, the server
 * saves nothing and names them; only "Tetap simpan" does it.
 */

const tr = translator("id");
const hex = (length: number) => crypto.randomUUID().replaceAll("-", "").slice(0, length);
/** An ISO time ↔ its hour in Jakarta; the day of a meal is fixed. */
const jakarta = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString();
const hour = (iso: string) => jakarta(iso).slice(11, 16);
const at = (iso: string, time: string) => `${jakarta(iso).slice(0, 10)}T${time}:00+07:00`;

type Entry = { id: string; gone?: true };
const on = <T extends Entry>(list: readonly T[]) => list.filter(entry => !entry.gone);
const off = <T extends Entry>(list: readonly T[]) => list.filter(entry => entry.gone);
const patched = <T extends Entry>(list: readonly T[], id: string, change: Partial<T>) => list.map(entry => entry.id === id ? { ...entry, ...change } : entry);
/** Taken off: kept with `gone` when it was saved before, dropped when it is new. */
const without = <T extends Entry>(list: readonly T[], id: string, saved: readonly Entry[] | undefined) =>
  saved?.some(entry => entry.id === id) ? [...list.filter(entry => entry.id !== id), ...patched(list.filter(entry => entry.id === id), id, { gone: true } as Partial<T>)] : list.filter(entry => entry.id !== id);
const moved = <T extends Entry>(list: readonly T[], index: number, by: -1 | 1) => [...moveItem(on(list), index, by), ...off(list)];
const blank = (option: MealOption) => !option.label.trim() && !option.detail?.trim() && !option.image;

export function MealEditor({ board, mealId, preview, onClose, onSaved }: { board: MealsBoard; mealId: string; preview: boolean; onClose: () => void; onSaved: (board: MealsBoard, text: string) => void }) {
  const id = useId();
  const saved = board.menu.find(meal => meal.id === mealId)!;
  const [draft, setDraft] = useState<Meal>(saved);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [affected, setAffected] = useState<AffectedPerson[] | null>(null);
  const [leaving, setLeaving] = useState(false);

  const change = (next: Partial<Meal>) => { setError(null); setLeaving(false); setDraft(now => ({ ...now, ...next })); };
  const changeGroups = (next: (groups: MealGroup[]) => MealGroup[]) => { setError(null); setLeaving(false); setDraft(now => ({ ...now, groups: next(now.groups) })); };
  const changeGroup = (group: string, next: (group: MealGroup) => Partial<MealGroup>) => changeGroups(groups => groups.map(entry => entry.id === group ? { ...entry, ...next(entry) } : entry));
  const changeOption = (group: string, option: string, next: Partial<MealOption>) => changeGroup(group, entry => ({ options: patched(entry.options, option, next) }));

  const close = () => { if (uploading) return; if (leaving || JSON.stringify(draft) === JSON.stringify(saved)) onClose(); else { setAffected(null); setLeaving(true); } };

  async function save(accept: number) {
    // A row added and left empty is not a mistake.
    const meal: Meal = { ...draft, groups: draft.groups.map(group => ({ ...group, options: group.options.filter(option => !blank(option) || saved.groups.some(old => old.options.some(entry => entry.id === option.id && old.id === group.id))) })) };
    const problem = mealProblem(meal);
    if (problem) { setError(problem); return; }
    if (preview) { setError("Pratinjau: tidak ada yang disimpan."); return; }
    setBusy(true); setError(null);
    try {
      const { data, message } = await adminRequest<MealMenuAnswer>(mainWamAdminApi.mealsMenu, { method: "PUT", body: JSON.stringify({ meal, version: board.version, accept }) });
      if (data?.saved) onSaved(data.board, message || "Menu tersimpan.");
      else if (data) setAffected(data.affected);
    } catch (problem) { setError(errorMessage(problem)); }
    finally { setBusy(false); }
  }

  async function upload(group: string, option: string, file: File | undefined) {
    if (!file) return;
    if (preview) { changeOption(group, option, { image: "/wam/makan/cakuut-tuna.webp" }); return; }
    setUploading(option); setError(null);
    try {
      const form = new FormData();
      form.set("file", (await shrink(file)).blob, "foto");
      const { data } = await adminRequest<{ image: string }>(mainWamAdminApi.mealsPhoto, { method: "POST", body: form });
      if (data) changeOption(group, option, { image: data.image });
    } catch (problem) { setError(errorMessage(problem)); }
    finally { setUploading(null); }
  }

  const groups = on(draft.groups), goneGroups = off(draft.groups);
  const title = mealTitle(saved, tr);
  const waiting = busy || uploading !== null;
  const footer = affected ? <>
    <ConsoleButton disabled={busy} onClick={() => setAffected(null)}>Kembali mengubah</ConsoleButton>
    <ConsoleButton variant="primary" type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Tetap simpan"}</ConsoleButton>
  </> : leaving ? <>
    <p className={css.leaving} role="alert">Perubahanmu belum disimpan.</p>
    <ConsoleButton onClick={onClose}>Buang perubahan</ConsoleButton>
    <ConsoleButton variant="primary" onClick={() => setLeaving(false)}>Lanjut mengubah</ConsoleButton>
  </> : <>
    <ConsoleButton disabled={waiting} onClick={close}>Batal</ConsoleButton>
    <ConsoleButton variant="primary" type="submit" disabled={waiting}>{busy ? "Menyimpan…" : uploading ? "Mengunggah foto…" : "Simpan menu"}</ConsoleButton>
  </>;

  return <SheetError.Provider value={error}>
    <Sheet title={affected ? `${affected.length} orang perlu memilih lagi` : `Ubah menu ${title}`} subtitle={affected ? title : "Peserta melihat perubahannya begitu disimpan."} wide busy={waiting}
      onClose={close} onSubmit={() => { if (!leaving) void save(affected?.length ?? 0); }} footer={footer}>
      {affected ? <div className={isi.group}>
        <p className={isi.note}>Belum disimpan. Dengan menu yang baru, pilihan mereka tidak lengkap atau tidak ada lagi. Kalau tetap disimpan, mereka diminta memilih lagi saat membuka aplikasi. Tidak ada notifikasi otomatis, jadi kabari mereka.</p>
        {board.closed && <p className={css.warning}>Vote sudah ditutup, jadi mereka tidak bisa memilih lagi sampai batas memilih diperpanjang.</p>}
        <ul className={css.people}>{affected.map(person => <li key={person.id}><strong>{person.name}</strong><span>{person.before}</span></li>)}</ul>
      </div> : <>
        <fieldset className={isi.group}>
          <legend>Tempat dan jam</legend>
          <Field id={`${id}-tempat`} label="Tempat makan"><input className="input" {...described(`${id}-tempat`)} value={draft.place} maxLength={MEAL_LIMITS.place} onChange={event => change({ place: event.target.value })} /></Field>
          <div className={isi.pair}>
            <Field id={`${id}-mulai`} label="Jam mulai (WIB)"><input className="input" type="time" {...described(`${id}-mulai`)} value={hour(draft.start)} onChange={event => { if (event.target.value) change({ start: at(saved.start, event.target.value) }); }} /></Field>
            <Field id={`${id}-selesai`} label="Jam selesai (WIB)"><input className="input" type="time" {...described(`${id}-selesai`)} value={hour(draft.end)} onChange={event => { if (event.target.value) change({ end: at(saved.start, event.target.value) }); }} /></Field>
          </div>
          <p className={isi.hint}>Hanya mengubah halaman vote. Agenda diubah sendiri di Rundown.</p>
          <Field id={`${id}-info`} label="Info untuk peserta" optional><input className="input" {...described(`${id}-info`)} value={draft.notice ?? ""} maxLength={MEAL_LIMITS.notice} placeholder="mis. Minuman tidak disediakan" onChange={event => change({ notice: event.target.value || undefined })} /></Field>
        </fieldset>

        {groups.map((group, place) => {
          const before = saved.groups.find(entry => entry.id === group.id), options = on(group.options), gone = off(group.options);
          const name = group.label.trim() || `kelompok ${place + 1}`;
          return <fieldset key={group.id} className={css.group}>
            <legend className="sr-only">{`Kelompok pilihan: ${name}`}</legend>
            <div className={css.groupHead}>
              <Field id={`${id}-${group.id}`} label="Nama kelompok"><input className="input" {...described(`${id}-${group.id}`)} value={group.label} maxLength={MEAL_LIMITS.label} placeholder="mis. Makanan" onChange={event => changeGroup(group.id, () => ({ label: event.target.value }))} /></Field>
              <Field id={`${id}-${group.id}-awalan`} label="Awalan nama" optional><input className="input" {...described(`${id}-${group.id}-awalan`)} value={group.prefix ?? ""} maxLength={MEAL_LIMITS.prefix} placeholder="mis. Sego Tempong" onChange={event => changeGroup(group.id, () => ({ prefix: event.target.value || undefined }))} /></Field>
            </div>
            <p className={isi.hint}>Peserta memilih satu dari kelompok ini.</p>
            <ol className={css.options} aria-label={`Pilihan ${name}`}>{options.map((option, index) => {
              const old = before?.options.find(entry => entry.id === option.id), people = old ? board.chosen[`${group.id}/${option.id}`] ?? 0 : 0;
              const said = option.label.trim() || `pilihan ${index + 1}`;
              return <li key={option.id} className={css.option}>
                <div className={css.photo}>
                  <label className={css.pick} title={option.image ? "Ganti foto" : "Tambah foto"}>
                    <input type="file" accept="image/webp,image/jpeg,image/png" className="sr-only" disabled={waiting} aria-label={`${option.image ? "Ganti" : "Tambah"} foto ${said}`} onChange={event => { void upload(group.id, option.id, event.target.files?.[0]); event.target.value = ""; }} />
                    {option.image
                      // eslint-disable-next-line @next/next/no-img-element -- a small square photo, already the right size
                      ? <img src={option.image} alt="" /> : <ImagePlus size={20} aria-hidden />}
                    <span>{uploading === option.id ? "Mengunggah…" : option.image ? "Ganti" : "Foto"}</span>
                  </label>
                  {option.image && <button type="button" className={isi.iconButton} onClick={() => changeOption(group.id, option.id, { image: undefined })} aria-label={`Hapus foto ${said}`} title="Hapus foto"><X size={16} aria-hidden /></button>}
                </div>
                <div className={css.words}>
                  <input className="input" aria-label={`Nama pilihan ${index + 1} di ${name}`} value={option.label} maxLength={MEAL_LIMITS.label} placeholder="Nama menu" onChange={event => changeOption(group.id, option.id, { label: event.target.value })} />
                  <input className="input" aria-label={`Keterangan ${said} (boleh kosong)`} value={option.detail ?? ""} maxLength={MEAL_LIMITS.detail} placeholder="Keterangan, mis. + nasi" onChange={event => changeOption(group.id, option.id, { detail: event.target.value || undefined })} />
                  {people > 0 && <p className={isi.hint}>{`${people} orang sudah memilih ini.`}{old?.label.trim() !== option.label.trim() && " Pilihan mereka ikut berganti nama. Kalau makanannya berbeda, hapus yang ini lalu tambah pilihan baru."}</p>}
                </div>
                <div className={css.moves}>
                  <button type="button" className={isi.iconButton} disabled={index === 0} onClick={() => changeGroup(group.id, entry => ({ options: moved(entry.options, index, -1) }))} aria-label={`Naikkan ${said}`} title="Naikkan"><ArrowUp size={18} aria-hidden /></button>
                  <button type="button" className={isi.iconButton} disabled={index === options.length - 1} onClick={() => changeGroup(group.id, entry => ({ options: moved(entry.options, index, 1) }))} aria-label={`Turunkan ${said}`} title="Turunkan"><ArrowDown size={18} aria-hidden /></button>
                  <button type="button" className={`${isi.iconButton} ${isi.iconDanger}`} disabled={uploading === option.id} onClick={() => changeGroup(group.id, entry => ({ options: without(entry.options, option.id, before?.options) }))} aria-label={`Hapus ${said}`} title="Hapus"><Trash2 size={18} aria-hidden /></button>
                </div>
              </li>;
            })}</ol>
            {options.length < MEAL_LIMITS.options && <button type="button" className={isi.textButton} onClick={() => changeGroup(group.id, entry => ({ options: [...on(entry.options), { id: `o-${hex(8)}`, label: "" }, ...off(entry.options)] }))}><Plus size={18} aria-hidden />{`Tambah pilihan ${name}`}</button>}
            <Gone list={gone} onBack={option => changeGroup(group.id, entry => ({ options: [...on(entry.options), ...patched(off(entry.options), option, { gone: undefined })].sort((a, b) => Number(!!a.gone) - Number(!!b.gone)) }))} />
            <SwitchRow title="Tanya panas atau dingin" sub="Untuk minuman. Peserta memilih suhunya juga." checked={!!group.heat} onChange={checked => changeGroup(group.id, () => ({ heat: checked || undefined }))} />
            {groups.length > 1 && <button type="button" className={`${isi.textButton} ${isi.dangerButton}`} onClick={() => changeGroups(list => without(list, group.id, saved.groups))}><Trash2 size={18} aria-hidden />{`Hapus kelompok ${name}`}</button>}
          </fieldset>;
        })}
        {groups.length < MEAL_LIMITS.groups && <div><ConsoleButton icon={<Plus size={16} />} onClick={() => changeGroups(list => [...on(list), { id: `${saved.id}-g-${hex(6)}`, label: "", options: [{ id: `o-${hex(8)}`, label: "" }] }, ...off(list)])}>Tambah kelompok pilihan</ConsoleButton></div>}
        <Gone list={goneGroups} what="Kelompok" onBack={group => changeGroups(list => patched(list, group, { gone: undefined }).sort((a, b) => Number(!!a.gone) - Number(!!b.gone)))} />
      </>}
    </Sheet>
  </SheetError.Provider>;
}

/** What was taken off, each with a way back. */
function Gone({ list, what = "Pilihan", onBack }: { list: readonly { id: string; label: string; detail?: string }[]; what?: string; onBack: (id: string) => void }) {
  if (!list.length) return null;
  return <div className={css.gone}>
    <p>{`${what} yang dihapus`}</p>
    <ul>{list.map(entry => { const name = [entry.label, entry.detail].filter(Boolean).join(" "); return <li key={entry.id}>
      <span>{name}</span>
      <button type="button" className={isi.textButton} onClick={() => onBack(entry.id)} aria-label={`Kembalikan ${name}`}><RotateCcw size={16} aria-hidden />Kembalikan</button>
    </li>; })}</ul>
  </div>;
}
