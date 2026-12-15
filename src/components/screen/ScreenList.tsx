"use client";

import { MonitorPlay, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { screenApi, screenPath, tvAdminPath } from "@/lib/routes";
import { SCREEN_SLUG, type EventScreen } from "@/lib/tv/event-screen";
import css from "./screen.module.css";

type Row = { id: string; slug: string; title: string; scenes: number };

/** Admin TV > Layar acara (15 Des 2026): the event screens, each opening its operator panel; a new one in two fields. */
export function ScreenList({ initial, origin, migration }: { initial: Row[] | null; origin: string; migration: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (initial === null) return <p className={css.problem}>Layar acara menunggu migrasi {migration}.</p>;
  const create = async () => {
    const address = slug.trim().toLowerCase();
    if (!title.trim()) { setProblem("Isi nama layar."); return; }
    if (!SCREEN_SLUG.test(address)) { setProblem("Alamat 2 sampai 32 huruf kecil, angka, dan tanda minus."); return; }
    setBusy(true); setProblem("");
    try {
      const made = (await adminRequest<EventScreen>(screenApi.adminScreens, { method: "POST", body: JSON.stringify({ title: title.trim(), slug: address }) })).data!;
      router.push(tvAdminPath.event(made.id));
    } catch (cause) { setProblem(errorMessage(cause)); setBusy(false); }
  };
  return <div className={css.adminList}>
    <p className={css.lead}>Satu layar utama per acara. Buka alamat layarnya di TV atau proyektor, lalu ketuk adegan dari HP.</p>
    <ul className={css.list}>
      {initial.map(row => <li key={row.id}>
        <Link className={css.screenRow} href={tvAdminPath.event(row.id)}>
          <MonitorPlay size={22} aria-hidden />
          <span className={css.info}><strong>{row.title}</strong><span>{origin.replace(/^https?:\/\//, "")}{screenPath(row.slug)} · {row.scenes} adegan</span></span>
          <span className={css.chip}>Kontrol</span>
        </Link>
      </li>)}
    </ul>
    {initial.length === 0 && <p className={css.empty}>Belum ada layar acara.</p>}
    <section className={css.form} aria-label="Layar baru">
      <h2>Layar baru</h2>
      <label className={css.field}>Nama<input value={title} maxLength={80} onChange={event => setTitle(event.target.value)} placeholder="mis. CTL Panggung" /></label>
      <label className={css.field}>Alamat layar<span className={css.row}><span>/screen/</span>
        <input value={slug} maxLength={32} onChange={event => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="ctl-panggung" /></span></label>
      {problem && <p role="alert" className={css.problem}>{problem}</p>}
      <div className={css.row}><button type="button" className={css.primary} onClick={() => void create()} disabled={busy}><Plus size={16} aria-hidden />{busy ? "Membuat…" : "Buat layar"}</button></div>
    </section>
  </div>;
}
