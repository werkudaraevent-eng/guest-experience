"use client";

import { useRef, useState, type FormEvent } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";
import { sheetCss as s } from "@/components/admin/shared/Sheet";
import { AdminApiError, adminRequest, errorMessage } from "@/components/admin/shared/api";
import { accessAdminLabels, dietaryAdminLabels } from "@/lib/rsvp-labels";
import { adminApi } from "@/lib/routes";
import type { AccessNeed, Dietary, RsvpRecord } from "@/lib/types";

/** A guest on the invitation list who has not answered yet. */
export type ListedGuest = { id: string; name: string };

type Values = {
  invitation: string; name: string; organization: string; attendance: "yes" | "no"; party: number;
  dietary: Dietary[]; allergy: string; dietaryOther: string; access: AccessNeed[]; accessOther: string; phone: string;
};
const empty: Values = { invitation: "", name: "", organization: "", attendance: "yes", party: 1, dietary: [], allergy: "", dietaryOther: "", access: [], accessOther: "", phone: "" };
const MAX_PARTY = 10;
const dietaryKeys = Object.keys(dietaryAdminLabels) as Dietary[];
const accessKeys = Object.keys(accessAdminLabels) as AccessNeed[];
const newKey = () => crypto.randomUUID();
/** Which answer field the server names for each form value, so a fixed field drops its message. */
const apiField: Partial<Record<keyof Values, string>> = { allergy: "allergy_details", dietaryOther: "dietary_other", accessOther: "access_other" };
const fromAnswer = (answer: RsvpRecord): Values => ({
  invitation: answer.invitation_id ?? "", name: answer.name, organization: answer.organization, attendance: answer.attendance,
  party: Math.max(1, answer.party_size ?? 1),
  dietary: [...new Set<Dietary>([...(answer.dietary ?? []), ...(answer.has_allergy ? ["allergy" as const] : [])])],
  allergy: answer.allergy_details ?? "", dietaryOther: answer.dietary_other ?? "", access: answer.access ?? [], accessOther: answer.access_other ?? "", phone: answer.phone ?? "",
});

/**
 * "Tambah jawaban" (2 Dec 2026): the committee records the answer of a guest who answered by phone,
 * chat or in person, so the BEO counts them. Who, whether they come, and only when they come: how
 * many, food and access. Food and access are toggles; a detail field opens only when it is needed.
 * Given `answer` (one the committee entered), the same form changes it ("Ubah jawaban") and can
 * delete it; its link to the invitation list stays as it is.
 */
export function AnswerForm({ eventId, guests = [], ready, answer, onSaved, onDone }: {
  eventId: string; guests?: ListedGuest[]; ready: boolean; answer?: RsvpRecord;
  onSaved: (message: string) => void; onDone: () => void;
}) {
  const editing = !!answer;
  const [values, setValues] = useState<Values>(() => answer ? fromAnswer(answer) : empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [taken, setTaken] = useState<string[]>([]);
  const key = useRef(newKey());
  const again = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Values>) => { setValues(v => ({ ...v, ...patch })); setFailure(""); setErrors(current => { const next = { ...current }; for (const field of Object.keys(patch) as (keyof Values)[]) delete next[apiField[field] ?? field]; return next; }); };
  const toggle = <T extends string>(list: T[], item: T) => list.includes(item) ? list.filter(x => x !== item) : [...list, item];
  const attending = values.attendance === "yes";
  const open = editing ? [] : guests.filter(guest => !taken.includes(guest.id));
  const url = answer ? `${adminApi(eventId, "responses")}/${answer.id}` : adminApi(eventId, "responses");

  function pick(id: string) {
    const before = guests.find(guest => guest.id === values.invitation)?.name ?? "";
    const chosen = guests.find(guest => guest.id === id)?.name ?? "";
    // The name follows the pick unless it was typed over.
    set({ invitation: id, ...(!values.name.trim() || values.name === before ? { name: chosen } : {}) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !ready) return;
    const more = again.current;
    const body = {
      name: values.name.trim(), organization: values.organization.trim(), attendance: values.attendance, phone: values.phone.trim(),
      party_size: attending ? values.party : 1, dietary: attending ? values.dietary : [], allergy_details: values.allergy.trim(), dietary_other: values.dietaryOther.trim(),
      access: attending ? values.access : [], access_other: values.accessOther.trim(),
      ...(editing ? {} : { invitation_id: values.invitation || null, idempotency_key: key.current }),
    };
    setBusy(true); setFailure(""); setErrors({});
    try {
      const result = await adminRequest<RsvpRecord>(url, { method: editing ? "PATCH" : "POST", body: JSON.stringify(body) });
      if (!editing && values.invitation) setTaken(list => [...list, values.invitation]);
      key.current = newKey();
      onSaved(result.message);
      if (more) { setValues(empty); nameRef.current?.focus(); } else onDone();
    } catch (error) {
      const fields = error instanceof AdminApiError ? error.fieldErrors : undefined;
      if (fields && Object.keys(fields).length) setErrors(Object.fromEntries(Object.entries(fields).map(([field, list]) => [field, list[0]])));
      setFailure(errorMessage(error));
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!answer || busy) return;
    if (!window.confirm(`Hapus jawaban ${answer.name}? Hitungan BEO ikut berkurang, dan tiket serta check-in tamu ini ikut terhapus. Tidak bisa dibatalkan.`)) return;
    setBusy(true); setFailure("");
    try { const result = await adminRequest<null>(url, { method: "DELETE" }); onSaved(result.message); onDone(); }
    catch (error) { setFailure(errorMessage(error)); }
    finally { setBusy(false); }
  }

  const err = (field: string) => errors[field];
  const incomplete = busy || !ready || values.name.trim().length < 2 || !values.organization.trim();
  const described = (id: string, field: string, hint = true) => err(field) ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return <form onSubmit={submit} className={s.form} aria-label={editing ? "Ubah jawaban tamu" : "Tambah jawaban tamu"} noValidate>
    {!ready && <Notice tone="warning">{editing ? "Ubah" : "Tambah"} jawaban menunggu migrasi <code>202612080001_rsvp_admin_entry.sql</code>. Setelah pemilik menerapkannya di Supabase, muat ulang halaman ini.</Notice>}
    {editing
      ? <p className="field-hint">Jawaban ini diisi panitia{answer.invitation_id ? " untuk tamu di Daftar tamu" : ""}. Perubahan langsung masuk hitungan BEO.</p>
      : <p className="field-hint">Untuk tamu yang menjawab lewat telepon, chat, atau langsung. Jawaban ini ditandai <strong>Diisi panitia</strong> dan langsung masuk hitungan BEO.</p>}
    <div className={s.fields}>
      {open.length > 0 && <Field name="answer-guest" label="Dari daftar tamu (opsional)" hint="Pilih supaya status tamu itu di Daftar tamu ikut berubah.">
        <select id="answer-guest" className="input" value={values.invitation} onChange={e => pick(e.target.value)} aria-describedby="answer-guest-hint">
          <option value="">Bukan dari daftar</option>
          {open.map(guest => <option key={guest.id} value={guest.id}>{guest.name}</option>)}
        </select>
      </Field>}
      <Field name="answer-name" label="Nama tamu" error={err("name")}>
        <input ref={nameRef} id="answer-name" className="input" value={values.name} maxLength={150} required autoComplete="off" onChange={e => set({ name: e.target.value })} aria-invalid={!!err("name")} aria-describedby={described("answer-name", "name", false)} />
      </Field>
      <Field name="answer-organization" label="Instansi atau keluarga" hint="Misalnya PT Sinar Abadi, atau Keluarga Budi." error={err("organization")}>
        <input id="answer-organization" className="input" value={values.organization} maxLength={200} required autoComplete="off" onChange={e => set({ organization: e.target.value })} aria-invalid={!!err("organization")} aria-describedby={described("answer-organization", "organization")} />
      </Field>
      <div className="field">
        <span className={s.fieldLabel} id="answer-attendance-label">Kehadiran</span>
        <div className={s.segment} role="radiogroup" aria-labelledby="answer-attendance-label">
          {(["yes", "no"] as const).map(option => <button key={option} type="button" role="radio" aria-checked={values.attendance === option} onClick={() => set({ attendance: option })}>{option === "yes" ? "Hadir" : "Tidak hadir"}</button>)}
        </div>
      </div>
      {attending && <>
        <div className="field">
          <span className={s.fieldLabel} id="answer-party-label">Jumlah orang</span>
          <div className={s.stepper} role="group" aria-labelledby="answer-party-label">
            <button type="button" onClick={() => set({ party: Math.max(1, values.party - 1) })} disabled={values.party <= 1} aria-label="Kurangi orang"><Minus size={18} aria-hidden="true" /></button>
            <output aria-live="polite">{values.party} orang</output>
            <button type="button" onClick={() => set({ party: Math.min(MAX_PARTY, values.party + 1) })} disabled={values.party >= MAX_PARTY} aria-label="Tambah orang"><Plus size={18} aria-hidden="true" /></button>
          </div>
          <p className="field-hint">Termasuk tamu ini.</p>
        </div>
        <fieldset className={s.group}>
          <legend>Makanan khusus (opsional)</legend>
          <div className={s.choices}>{dietaryKeys.map(item => <label key={item}><input type="checkbox" checked={values.dietary.includes(item)} onChange={() => set({ dietary: toggle(values.dietary, item) })} /> {dietaryAdminLabels[item]}</label>)}</div>
          {values.dietary.includes("allergy") && <Field name="answer-allergy" label="Alergi apa?" error={err("allergy_details")}>
            <input id="answer-allergy" className="input" value={values.allergy} maxLength={1000} placeholder="Misalnya kacang, udang" onChange={e => set({ allergy: e.target.value })} aria-invalid={!!err("allergy_details")} aria-describedby={described("answer-allergy", "allergy_details", false)} />
          </Field>}
          {values.dietary.includes("other") && <Field name="answer-food-other" label="Makanan lainnya" error={err("dietary_other")}>
            <input id="answer-food-other" className="input" value={values.dietaryOther} maxLength={300} placeholder="Misalnya tanpa daging sapi" onChange={e => set({ dietaryOther: e.target.value })} aria-invalid={!!err("dietary_other")} aria-describedby={described("answer-food-other", "dietary_other", false)} />
          </Field>}
        </fieldset>
        <fieldset className={s.group}>
          <legend>Kebutuhan akses (opsional)</legend>
          <div className={s.choices}>{accessKeys.map(item => <label key={item}><input type="checkbox" checked={values.access.includes(item)} onChange={() => set({ access: toggle(values.access, item) })} /> {accessAdminLabels[item]}</label>)}</div>
          {values.access.includes("other") && <Field name="answer-access-other" label="Akses lainnya" error={err("access_other")}>
            <input id="answer-access-other" className="input" value={values.accessOther} maxLength={300} onChange={e => set({ accessOther: e.target.value })} aria-invalid={!!err("access_other")} aria-describedby={described("answer-access-other", "access_other", false)} />
          </Field>}
        </fieldset>
      </>}
      <Field name="answer-phone" label="Nomor HP (opsional)" hint="Untuk menghubungi tamu bila perlu." error={err("phone")}>
        <input id="answer-phone" className="input" inputMode="tel" value={values.phone} maxLength={30} placeholder="0812 3456 7890" autoComplete="off" onChange={e => set({ phone: e.target.value })} aria-invalid={!!err("phone")} aria-describedby={described("answer-phone", "phone")} />
      </Field>
    </div>
    {failure && <Notice tone="error" role="alert">{failure}</Notice>}
    {editing ? <>
      <div className={s.formActions}>
        <Button type="submit" disabled={incomplete} onClick={() => { again.current = false; }}>Simpan perubahan</Button>
        <Button type="button" variant="quiet" onClick={onDone}>Batal</Button>
      </div>
      <div className={s.danger}>
        <button type="button" onClick={() => void remove()} disabled={busy || !ready}><Trash2 size={16} aria-hidden="true" /> Hapus jawaban</button>
      </div>
    </> : <div className={s.formActions}>
      <Button type="submit" disabled={incomplete} onClick={() => { again.current = false; }}>Simpan</Button>
      <Button type="submit" variant="secondary" disabled={incomplete} onClick={() => { again.current = true; }}>Simpan dan tambah lagi</Button>
    </div>}
  </form>;
}
