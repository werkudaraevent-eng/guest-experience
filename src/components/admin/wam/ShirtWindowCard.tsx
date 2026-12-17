"use client";

import { useState } from "react";
import { Notice, Field } from "@/components/ui";
import { Card, ConsoleButton, Pill } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { shirtState, shirtStateLine, type ShirtState, type ShirtWindow } from "@/lib/pra-wam/shirt-size";
import { SHIRT_ADMIN_WINDOW } from "@/lib/routes";
import css from "./shirts-admin.module.css";

/** An ISO moment as a datetime-local value in WIB, and back. */
const toWibInput = (iso: string | null) => iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : "";
const fromWibInput = (value: string) => value ? `${value}:00+07:00` : null;

type Message = { tone: "success" | "error"; text: string } | null;
const tones: Record<ShirtState, "ok" | "warn" | "neutral" | "bad"> = { buka: "ok", belum: "warn", mati: "neutral", tutup: "bad" };
const labels: Record<ShirtState, string> = { buka: "Sedang buka", belum: "Belum dibuka", mati: "Dimatikan", tutup: "Sudah ditutup" };

/**
 * Admin WAM → Ukuran kaos: when people may choose. A switch, and a start and an end that can be left
 * empty (WIB). Saved as one row of pw_settings; the people see it the next time they open the app.
 */
export function ShirtWindowCard({ initial, nowIso, url = SHIRT_ADMIN_WINDOW }: { initial: ShirtWindow; nowIso: string; url?: string }) {
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [opensAt, setOpensAt] = useState(toWibInput(initial.opensAt));
  const [closesAt, setClosesAt] = useState(toWibInput(initial.closesAt));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [now, setNow] = useState(() => new Date(nowIso));

  const draft: ShirtWindow = { enabled, opensAt: fromWibInput(opensAt), closesAt: fromWibInput(closesAt) };
  const orderWrong = !!draft.opensAt && !!draft.closesAt && Date.parse(draft.closesAt) <= Date.parse(draft.opensAt);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const state = shirtState(saved, now);

  async function save() {
    setBusy(true); setMessage(null);
    try {
      const result = await adminRequest<{ window: ShirtWindow }>(url, { method: "PUT", body: JSON.stringify(draft) });
      const next = result.data?.window ?? draft;
      setSaved(next); setNow(new Date());
      setMessage({ tone: "success", text: result.message });
    } catch (problem) { setMessage({ tone: "error", text: errorMessage(problem) }); }
    finally { setBusy(false); }
  }

  return <Card title={<span className={css.windowTitle}>Pemilihan<Pill tone={tones[state]}>{labels[state]}</Pill></span>} headingLevel={2}>
    <p className={css.windowLine}>{shirtStateLine(saved, now)}</p>
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
    <form className={css.windowForm} noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
      <label className={css.switch}>
        <input type="checkbox" checked={enabled} onChange={event => { setEnabled(event.target.checked); setMessage(null); }} disabled={busy} />
        <span><strong>Buka pemilihan ukuran</strong><small>Matikan untuk menutup sekarang. Kartu di Beranda peserta mengikuti saklar ini.</small></span>
      </label>
      <div className={css.windowFields}>
        <Field label="Mulai (WIB)" name="shirt-opens" hint="Kosongkan untuk langsung buka begitu saklar menyala.">
          <input id="shirt-opens" type="datetime-local" className="input" value={opensAt} disabled={busy} onChange={event => { setOpensAt(event.target.value); setMessage(null); }} />
        </Field>
        <Field label="Tutup otomatis (WIB)" name="shirt-closes" hint="Kosongkan bila ditutup lewat saklar saja." error={orderWrong ? "Waktu tutup harus setelah waktu mulai." : undefined}>
          <input id="shirt-closes" type="datetime-local" className="input" value={closesAt} disabled={busy} onChange={event => { setClosesAt(event.target.value); setMessage(null); }} aria-invalid={orderWrong} />
        </Field>
      </div>
      <div className={css.windowActions}>
        <ConsoleButton variant="primary" type="submit" disabled={busy || orderWrong || !changed}>{busy ? "Menyimpan…" : "Simpan pengaturan"}</ConsoleButton>
      </div>
    </form>
  </Card>;
}
