"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Circle, Eye, EyeOff } from "lucide-react";
import { useForgot, useNewPassword, useSignIn } from "@/components/booking/BookingAuth";
import styles from "@/components/hr/auth.module.css";
import { RESET_NOTE_MAX } from "@/lib/pra-wam/reset-requests";
import { HOSTING_PATH, hostingPath } from "@/lib/routes";

/*
 * Hosting's own sign-in, Lupa password and first new password (8 Dec 2026): its own name, in the
 * look of WG People's (the same blue page and white sheet). Behind them is the employee's one
 * account (the same email and password as WAM, Booking, WG People and Coffee), through the same
 * hooks, so nobody gets a second password. Indonesian only.
 */

const paths = { home: hostingPath.home, newPassword: hostingPath.newPassword };

function AuthShell({ page, headline, lead, children }: { page: string; headline: string; lead: string; children: ReactNode }) {
  useEffect(() => { document.title = `${page} · Hosting`; }, [page]);
  return <div className={styles.page}>
    <header className={styles.top}>
      <div className={styles.topBar}><p className={styles.brand}><img src={`${HOSTING_PATH}/icon-192.png`} alt="" width={40} height={40} className={styles.brandIcon} />Hosting</p></div>
      <div className={styles.pitch}><p className={styles.headline}>{headline}</p><p className={styles.pitchLead}>{lead}</p></div>
    </header>
    <main className={styles.sheet}>
      <div className={styles.sheetInner}>{children}</div>
      <p className={styles.foot}>Journey by Werkudara</p>
    </main>
  </div>;
}

function Secret({ id, label, value, onChange, autoComplete, error }: { id: string; label: string; value: string; onChange(value: string): void; autoComplete: string; error?: string }) {
  const [show, setShow] = useState(false);
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <div className={styles.secret}>
      <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={event => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
      <button type="button" className={styles.eye} onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? `Sembunyikan ${label.toLowerCase()}` : `Lihat ${label.toLowerCase()}`}>{show ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}</button>
    </div>
    {error && <p id={`${id}-error`} className={styles.fieldError}>{error}</p>}
  </div>;
}
function Problem({ text }: { text: string }) {
  return <p className={styles.problem} role="alert"><AlertTriangle size={18} aria-hidden /><span>{text}</span></p>;
}

/** Masuk: email and password. `next`: where to go afterwards (an address of the app only). */
export function HostingLogin({ next }: { next: string | null }) {
  const { email, setEmail, password, setPassword, busy, error, submit } = useSignIn(next, paths);
  return <AuthShell page="Masuk" headline="Tamu disambut seperti di rumah." lead="Siapkan kedatangan tamumu dari HP: undangan lewat WhatsApp, dan tim GA ikut tahu.">
    <h1 className={styles.title}>Masuk</h1>
    <p className={styles.lead}>Masuk dengan akun WAM atau Journey-mu: email kantor dan password yang sama.</p>
    <form className={styles.form} onSubmit={submit} noValidate>
      {error && <Problem text={error} />}
      <div className={styles.field}>
        <label htmlFor="hosting-email">Email</label>
        <input id="hosting-email" type="email" autoComplete="username" inputMode="email" placeholder="nama@werkudara.com" value={email} onChange={event => setEmail(event.target.value)} required />
      </div>
      <Secret id="hosting-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
      <button type="submit" className={styles.action} disabled={busy || !email || !password}>{busy ? "Memeriksa…" : "Masuk"}</button>
      <Link href={hostingPath.forgot} className={styles.link}>Lupa password?</Link>
    </form>
  </AuthShell>;
}

/** Lupa password: a request to the admin to reset the account to its first password; the same answer for every email. */
export function HostingForgot() {
  const { email, setEmail, note, setNote, busy, error, done, submit } = useForgot();
  if (done) return <AuthShell page="Permintaan terkirim" headline="Permintaan terkirim." lead="Admin akan mengatur ulang password-mu.">
    <h1 className={styles.title}>Permintaan terkirim</h1>
    <p className={styles.ok} role="status"><CheckCircle2 size={20} aria-hidden /><span>Kalau email itu terdaftar, admin mengatur ulang password-mu ke password awal. Setelah dikabari, masuk dengan password awal lalu buat password baru.</span></p>
    <Link href={hostingPath.login()} className={styles.action}><ArrowLeft size={18} aria-hidden /> Kembali ke Masuk</Link>
  </AuthShell>;
  return <AuthShell page="Lupa password" headline="Lupa password?" lead="Minta admin mengatur ulang password-mu ke password awal.">
    <h1 className={styles.title}>Lupa password</h1>
    <form className={styles.form} onSubmit={submit} noValidate>
      {error && <Problem text={error.text} />}
      <div className={styles.field}>
        <label htmlFor="hosting-lupa-email">Email</label>
        <input id="hosting-lupa-email" type="email" autoComplete="username" inputMode="email" placeholder="nama@werkudara.com" value={email} onChange={event => setEmail(event.target.value)} required aria-invalid={Boolean(error?.email)} aria-describedby={error?.email ? "hosting-lupa-email-error" : undefined} />
        {error?.email && <p id="hosting-lupa-email-error" className={styles.fieldError}>{error.email}</p>}
      </div>
      <div className={styles.field}>
        <label htmlFor="hosting-lupa-catatan">Catatan untuk admin <span className={styles.optional}>(opsional)</span></label>
        <textarea id="hosting-lupa-catatan" maxLength={RESET_NOTE_MAX} value={note} onChange={event => setNote(event.target.value)} />
      </div>
      <button type="submit" className={styles.action} disabled={busy || !email}>{busy ? "Mengirim…" : "Kirim permintaan"}</button>
      <Link href={hostingPath.login()} className={styles.link}><ArrowLeft size={16} aria-hidden /> Kembali ke Masuk</Link>
    </form>
  </AuthShell>;
}

/** Right after signing in with the first password: a new one, or later. */
export function HostingNewPassword({ next }: { next: string }) {
  const { form, set, busy, error, fields, rules, ready, submit } = useNewPassword(next);
  return <AuthShell page="Password baru" headline="Buat password baru." lead="Kamu masuk dengan password awal. Ganti sekarang supaya akunmu aman.">
    <h1 className={styles.title}>Buat password baru</h1>
    <form className={styles.form} onSubmit={submit} noValidate>
      {error && <Problem text={error} />}
      <Secret id="hosting-awal" label="Password awal" value={form.current} onChange={set("current")} autoComplete="current-password" error={fields.current} />
      <Secret id="hosting-baru" label="Password baru" value={form.next} onChange={set("next")} autoComplete="new-password" error={fields.next} />
      <Secret id="hosting-ulang" label="Ulangi password baru" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" error={fields.confirm} />
      <ul className={styles.rules} aria-label="Syarat password">{rules.map(rule => <li key={rule.id} data-ok={rule.ok || undefined}>
        {rule.ok ? <Check size={16} aria-hidden /> : <Circle size={16} aria-hidden />}{rule.label}<span className={styles.srOnly}>{rule.ok ? " (terpenuhi)" : " (belum)"}</span>
      </li>)}</ul>
      <button type="submit" className={styles.action} disabled={busy || !ready}>{busy ? "Menyimpan…" : "Simpan password"}</button>
      <Link href={next} className={styles.link}>Nanti saja</Link>
    </form>
  </AuthShell>;
}
