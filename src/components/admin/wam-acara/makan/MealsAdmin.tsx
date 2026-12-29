"use client";

import { useState } from "react";
import { Download, Eye, EyeOff, Pencil } from "lucide-react";
import { ConsoleButton, ConsoleButtonLink, Pill } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import type { MealsBoard, MealsSettings } from "@/lib/main-wam/makan";
import { mainWamAdminApi } from "@/lib/routes";
import isi from "../isi/isi.module.css";
import css from "./meals-admin.module.css";
import { MealEditor } from "./MealEditor";

/*
 * Admin WAM 2026 → Menu makan (owner, 28 Dec 2026): one switch and one closing time for the whole vote, how many
 * of each dish and drink, and by name who picked what. "Ubah menu" (owner, 29 Dec 2026) changes one meal: MealEditor.
 */

const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(" pukul ", " ");
/** <input type=datetime-local> in Jakarta time ↔ ISO. */
const toLocal = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16);
const fromLocal = (value: string) => new Date(`${value}:00+07:00`).toISOString();

export function MealsAdmin({ initial, preview = false }: { initial: MealsBoard | null; preview?: boolean }) {
  const [board, setBoard] = useState(initial);
  const [closesAt, setClosesAt] = useState(() => initial ? toLocal(initial.closesAt) : "");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function change(input: MealsSettings) {
    if (busy) return;
    if (preview) { setMessage({ text: "Pratinjau: tidak ada yang diubah.", bad: false }); return; }
    setBusy(true); setMessage(null);
    try {
      const { data, message: text } = await adminRequest<MealsBoard>(mainWamAdminApi.meals, { method: "PATCH", body: JSON.stringify(input) });
      if (data) { setBoard(data); setClosesAt(toLocal(data.closesAt)); }
      setMessage({ text: text || "Tersimpan.", bad: false });
    } catch (error) {
      setMessage({ text: errorMessage(error), bad: true });
    } finally { setBusy(false); }
  }

  if (!board) return <p className={isi.note} role="alert">Menu makan belum dapat dimuat. Muat ulang halaman ini.</p>;
  if (!board.migrated) return <div className={isi.empty}><h2>Menunggu pembaruan sistem</h2><p>Vote menu makan aktif setelah pembaruan database dijalankan. Hubungi tim CoE.</p></div>;

  const total = board.people.length;
  const complete = board.people.filter(person => person.picks.every(Boolean)).length;
  return <div className={css.page}>
    {message && <p className={message.bad ? css.bad : css.ok} role={message.bad ? "alert" : "status"}>{message.text}</p>}

    <section className={css.card} aria-labelledby="makan-tampil">
      <div className={css.head}>
        <h2 id="makan-tampil">{`${complete} dari ${total} peserta sudah lengkap`}</h2>
        {!board.active ? <Pill>Tersembunyi</Pill> : board.closed ? <Pill tone="blue">Ditutup</Pill> : <Pill tone="ok">Tampil</Pill>}
      </div>
      <p className={isi.note}>{!board.active ? "Peserta tidak melihat vote ini. Pilihan yang sudah masuk tetap tersimpan."
        : `${board.testing ? "Aplikasi masih mode uji, jadi baru penguji yang melihatnya di Beranda. Peserta langsung melihatnya saat aplikasi dibuka untuk semua." : "Peserta melihatnya di Beranda."} ${board.closed ? "Ditutup" : "Bisa memilih sampai"} ${when(board.closesAt)} WIB.`}</p>
      <form className={css.closing} onSubmit={event => { event.preventDefault(); if (closesAt) void change({ closesAt: fromLocal(closesAt) }); }}>
        <div className={isi.field}>
          <label htmlFor="makan-tutup">Batas memilih (WIB)</label>
          <input id="makan-tutup" className="input" type="datetime-local" value={closesAt} disabled={busy} onChange={event => setClosesAt(event.target.value)} />
        </div>
        <ConsoleButton type="submit" disabled={busy || !closesAt || closesAt === toLocal(board.closesAt)}>Simpan batas</ConsoleButton>
      </form>
      <div className={css.actions}>
        {board.active
          ? <ConsoleButton icon={<EyeOff size={16} />} disabled={busy} onClick={() => void change({ active: false })}>Sembunyikan dari peserta</ConsoleButton>
          : <ConsoleButton variant="primary" icon={<Eye size={16} />} disabled={busy} onClick={() => void change({ active: true })}>Tampilkan ke peserta</ConsoleButton>}
        <ConsoleButtonLink href={mainWamAdminApi.mealsExport} icon={<Download size={16} />}>Unduh daftar (.csv)</ConsoleButtonLink>
      </div>
    </section>

    {!board.editable && <p className={isi.note}>Menu belum bisa diubah dari sini. Fitur ini menunggu pembaruan database, hubungi tim CoE.</p>}
    <div className={css.meals}>
      {board.meals.map(meal => <section key={meal.id} className={css.card} aria-labelledby={`makan-${meal.id}`}>
        <div className={css.head}>
          <h2 id={`makan-${meal.id}`}>{meal.title}</h2>
          {board.editable && <ConsoleButton icon={<Pencil size={16} />} disabled={busy} onClick={() => setEditing(meal.id)} aria-label={`Ubah menu ${meal.title}`}>Ubah menu</ConsoleButton>}
          <p className={isi.note}>{`${meal.place} · ${meal.answered} dari ${total} sudah memilih`}</p>
        </div>
        {meal.groups.map((group, index) => <div key={index}>
          <h3 className={css.group}>{group.label}</h3>
          <ul className={css.counts}>{group.options.map((option, at) => <li key={at}><span>{option.name}</span><b>{option.count}</b></li>)}</ul>
        </div>)}
      </section>)}
    </div>

    <section className={css.card} aria-labelledby="makan-orang">
      <h2 id="makan-orang">Siapa memilih apa</h2>
      {board.outside > 0 && <p className={isi.note}>{`${board.outside} orang di luar daftar peserta ikut mencoba. Pilihannya tidak dihitung.`}</p>}
      {total ? <div className={css.scroll} tabIndex={0} role="region" aria-labelledby="makan-orang">
        <table className={css.table}>
          <thead><tr><th scope="col">Nama</th>{board.meals.map(meal => <th key={meal.id} scope="col">{meal.title}</th>)}</tr></thead>
          <tbody>{board.people.map(person => <tr key={person.id}>
            <th scope="row">{person.name}<span>{person.department}</span></th>
            {person.picks.map((pick, index) => <td key={board.meals[index].id}>{pick || (person.again[index]
              ? <><strong className={css.again}>Perlu memilih lagi</strong><span className={css.before}>{`Sebelumnya: ${person.again[index]}`}</span></>
              : <span className={css.none}>Belum memilih</span>)}</td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p className={isi.note}>Belum ada peserta. Daftarnya mengikuti anggota di Kelompok.</p>}
    </section>

    {editing && <MealEditor board={board} mealId={editing} preview={preview} onClose={() => setEditing(null)}
      onSaved={(next, text) => { setBoard(next); setEditing(null); setMessage({ text, bad: false }); }} />}
  </div>;
}
