"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Download, Ellipsis, Lightbulb, MessageCircle, Pencil, Plus, Search, Send, Trash2, UserPlus, X } from "lucide-react";
import css from "./admin-samping.module.css";
import p from "./pola.module.css";
import { Avatar, Pill } from "./parts";

/*
 * Pattern "Daftar" (list), shown on Daftar tamu: numbers that are filters, one row per guest, a click
 * on the name opens the detail in a side sheet, ticks select several for one action, and an empty
 * result offers the next step. Sample data only.
 */

type GuestState = "yes" | "pending" | "no";
type Guest = { id: number; name: string; org: string; phone: string; state: GuestState; group: string; opened?: string; note?: string };
export const SAMPLE_GUESTS: Guest[] = [
  { id: 1, name: "Contoh Budi Santoso", org: "PT Sinar Abadi · Direktur", phone: "0812 0000 1001", state: "yes", group: "VIP", opened: "Dibuka 1 Des, 09.12" },
  { id: 2, name: "Contoh Rina Wulandari", org: "PT Sinar Abadi · HR", phone: "0812 0000 1002", state: "yes", group: "Umum", opened: "Dibuka 1 Des, 10.40" },
  { id: 3, name: "Contoh Andi Pratama", org: "PT Sinar Abadi · Keuangan", phone: "0812 0000 1003", state: "pending", group: "Umum", opened: "Dibuka 30 Nov, 16.05" },
  { id: 4, name: "Contoh Sari Melati", org: "PT Sinar Abadi · Pemasaran", phone: "0812 0000 1004", state: "yes", group: "Umum", opened: "Dibuka 1 Des, 08.02" },
  { id: 5, name: "Contoh Yoga Prasetyo", org: "PT Sinar Abadi · IT", phone: "0812 0000 1005", state: "no", group: "Umum", opened: "Dibuka 29 Nov, 19.30", note: "Ada rapat di luar kota." },
  { id: 6, name: "Contoh Maya Putri", org: "PT Sinar Abadi · Legal", phone: "0812 0000 1006", state: "pending", group: "Umum" },
  { id: 7, name: "Contoh Dimas Saputra", org: "PT Sinar Abadi · Operasional", phone: "0812 0000 1007", state: "yes", group: "Panitia", opened: "Dibuka 2 Des, 07.15" },
  { id: 8, name: "Contoh Lestari Ayu", org: "PT Sinar Abadi · Direktur Utama", phone: "0812 0000 1008", state: "pending", group: "VIP" },
];
const STATE: Record<GuestState, { label: string; tone: string }> = { yes: { label: "Akan hadir", tone: "ok" }, pending: { label: "Belum menjawab", tone: "draft" }, no: { label: "Tidak hadir", tone: "muted" } };
const GROUPS = ["Umum", "VIP", "Panitia"];
type Filter = "all" | GuestState;
const FILTERS: { key: Filter; label: string }[] = [{ key: "all", label: "Semua tamu" }, { key: "yes", label: "Akan hadir" }, { key: "pending", label: "Belum menjawab" }, { key: "no", label: "Tidak hadir" }];

type Sheet = { mode: "view"; id: number } | { mode: "add"; name?: string } | { mode: "edit"; id: number } | null;

/** A dialog that opens as a side sheet (bottom sheet on the phone) while `open`. */
function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);
  return ref;
}

export function GuestPage({ onToast }: { onToast: (text: string) => void }) {
  const [guests, setGuests] = useState(SAMPLE_GUESTS);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [confirm, setConfirm] = useState<number[] | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [tip, setTip] = useState(true);
  const sheetRef = useModal(sheet !== null);
  const confirmRef = useModal(confirm !== null);

  useEffect(() => {
    if (menuFor === null) return;
    const close = (event: PointerEvent) => { if (!(event.target as Element).closest("[data-row-menu]")) setMenuFor(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuFor(null); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [menuFor]);

  const words = query.trim().toLowerCase();
  const count = (key: Filter) => guests.filter(guest => key === "all" || guest.state === key).length;
  const shown = guests.filter(guest => (filter === "all" || guest.state === filter) && (!words || `${guest.name} ${guest.org} ${guest.phone}`.toLowerCase().includes(words)));
  const allPicked = shown.length > 0 && shown.every(guest => picked.has(guest.id));
  const toggle = (id: number) => setPicked(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(shown.map(guest => guest.id)));
  const setState = (ids: number[], state: GuestState) => { setGuests(list => list.map(guest => ids.includes(guest.id) ? { ...guest, state } : guest)); onToast(ids.length > 1 ? `${ids.length} tamu diubah menjadi ${STATE[state].label}` : `Status diubah menjadi ${STATE[state].label}`); };
  const remove = (ids: number[]) => {
    setGuests(list => list.filter(guest => !ids.includes(guest.id)));
    setPicked(new Set());
    setConfirm(null);
    setSheet(null);
    onToast(ids.length > 1 ? `${ids.length} tamu dihapus` : "Tamu dihapus");
  };
  const save = (guest: Omit<Guest, "id">, id?: number, again = false) => {
    if (id) { setGuests(list => list.map(item => item.id === id ? { ...item, ...guest } : item)); setSheet({ mode: "view", id }); onToast("Perubahan disimpan"); return; }
    const next = Math.max(0, ...guests.map(item => item.id)) + 1;
    setGuests(list => [{ ...guest, id: next }, ...list]);
    setFilter("all");
    setQuery("");
    onToast(`${guest.name} ditambahkan`);
    setSheet(again ? { mode: "add" } : null);
  };
  const current = sheet && sheet.mode !== "add" ? guests.find(guest => guest.id === sheet.id) : undefined;
  const pickedIds = [...picked];

  return <>
    {tip && <div className={p.tip} role="note">
      <Lightbulb size={18} aria-hidden="true" />
      <p><strong>Cara cepat:</strong> klik nama tamu untuk melihat dan mengubah datanya. Centang beberapa tamu untuk mengirim pengingat sekaligus.</p>
      <button type="button" className={css.iconButton} aria-label="Tutup petunjuk" onClick={() => setTip(false)}><X size={18} aria-hidden="true" /></button>
    </div>}

    <div className={p.filters} role="group" aria-label="Saring tamu">
      {FILTERS.map(item => <button key={item.key} type="button" className={p.filter} data-tone={item.key} aria-pressed={filter === item.key} onClick={() => { setFilter(item.key); setPicked(new Set()); }}>
        <span>{item.label}</span><strong>{count(item.key)}</strong>
      </button>)}
    </div>

    <div className={p.toolbar}>
      <label className={css.searchField}><Search size={18} aria-hidden="true" /><span className="sr-only">Cari tamu</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari nama, perusahaan, atau nomor" /></label>
      <div className={p.toolbarActions}>
        <button type="button" className={css.secondary} onClick={() => onToast("Prototipe: mengunduh daftar tamu (Excel)")}><Download size={17} aria-hidden="true" /> Unduh Excel</button>
        <button type="button" className={css.primary} onClick={() => setSheet({ mode: "add" })}><Plus size={18} aria-hidden="true" /> Tambah tamu</button>
      </div>
    </div>

    <section className={`${css.card} ${css.flush}`} aria-label="Daftar tamu">
      {shown.length === 0 ? <div className={p.empty}>
        <span className={p.emptyIcon}><UserPlus size={24} aria-hidden="true" /></span>
        {guests.length === 0 ? <><strong>Belum ada tamu</strong><p>Tambah tamu satu per satu, atau unggah daftar dari Excel.</p>
          <button type="button" className={css.primary} onClick={() => setSheet({ mode: "add" })}><Plus size={18} aria-hidden="true" /> Tambah tamu pertama</button></>
          : words ? <><strong>Tidak ada tamu bernama “{query.trim()}”</strong><p>Periksa ejaannya, atau tambahkan sebagai tamu baru.</p>
            <button type="button" className={css.primary} onClick={() => setSheet({ mode: "add", name: query.trim() })}><Plus size={18} aria-hidden="true" /> Tambah “{query.trim()}”</button></>
            : <><strong>Belum ada tamu di sini</strong><p>Pilih <b>Semua tamu</b> untuk melihat seluruh daftar.</p>
              <button type="button" className={css.secondary} onClick={() => setFilter("all")}>Lihat semua tamu</button></>}
      </div> : <>
        <div className={p.tableHead}>
          <label className={p.check}><input type="checkbox" checked={allPicked} onChange={toggleAll} /><span className="sr-only">Pilih semua tamu yang tampil</span></label>
          <span>Nama</span><span className={p.colPhone}>WhatsApp</span><span>Status</span><span className="sr-only">Aksi</span>
        </div>
        <ul className={css.table}>{shown.map(guest => <li key={guest.id} className={p.guest} data-picked={picked.has(guest.id) || undefined}>
          <label className={p.check}><input type="checkbox" checked={picked.has(guest.id)} onChange={() => toggle(guest.id)} /><span className="sr-only">Pilih {guest.name}</span></label>
          <button type="button" className={p.person} onClick={() => setSheet({ mode: "view", id: guest.id })}>
            <Avatar name={guest.name} size={38} />
            <span className={css.rowText}><strong>{guest.name}{guest.group !== "Umum" && <span className={p.group}>{guest.group}</span>}</strong><small>{guest.org}</small></span>
          </button>
          <span className={p.colPhone}>{guest.phone}</span>
          <span className={p.colState}><Pill tone={STATE[guest.state].tone}>{STATE[guest.state].label}</Pill></span>
          <span className={p.rowActions} data-row-menu>
            <button type="button" className={css.ghostButton} onClick={() => onToast(`Prototipe: membuka WhatsApp ke ${guest.name}`)} aria-label={`Kirim WhatsApp ke ${guest.name}`}><MessageCircle size={16} aria-hidden="true" /><span className={p.hideSmall}>WA</span></button>
            <button type="button" className={css.iconButton} aria-label={`Lainnya untuk ${guest.name}`} aria-expanded={menuFor === guest.id} onClick={() => setMenuFor(menuFor === guest.id ? null : guest.id)}><Ellipsis size={18} aria-hidden="true" /></button>
            {menuFor === guest.id && <div className={p.menu} role="menu">
              <button type="button" role="menuitem" onClick={() => { setMenuFor(null); setSheet({ mode: "edit", id: guest.id }); }}><Pencil size={16} aria-hidden="true" /> Ubah data</button>
              <button type="button" role="menuitem" onClick={() => { setMenuFor(null); onToast(`Undangan dikirim ulang ke ${guest.name}`); }}><Send size={16} aria-hidden="true" /> Kirim ulang undangan</button>
              <button type="button" role="menuitem" data-danger onClick={() => { setMenuFor(null); setConfirm([guest.id]); }}><Trash2 size={16} aria-hidden="true" /> Hapus tamu</button>
            </div>}
          </span>
        </li>)}</ul>
      </>}
    </section>

    {picked.size > 0 && <div className={p.bulk} role="region" aria-label="Aksi untuk tamu terpilih">
      <strong>{picked.size} tamu dipilih</strong>
      <button type="button" onClick={() => { onToast(`Pengingat WhatsApp dikirim ke ${picked.size} tamu`); setPicked(new Set()); }}><Send size={16} aria-hidden="true" /><span className={p.bulkLabel}>Kirim pengingat</span></button>
      <button type="button" onClick={() => { setState(pickedIds, "yes"); setPicked(new Set()); }}><Check size={16} aria-hidden="true" /><span className={p.bulkLabel}>Tandai hadir</span></button>
      <button type="button" data-danger onClick={() => setConfirm(pickedIds)}><Trash2 size={16} aria-hidden="true" /><span className={p.bulkLabel}>Hapus</span></button>
      <button type="button" className={p.bulkClose} aria-label="Batalkan pilihan" onClick={() => setPicked(new Set())}><X size={18} aria-hidden="true" /></button>
    </div>}

    <dialog ref={sheetRef} className={p.sheet} aria-label={sheet?.mode === "add" ? "Tambah tamu" : "Detail tamu"} onClose={() => setSheet(null)}
      onClick={event => { if (event.target === sheetRef.current) setSheet(null); }}>
      {sheet?.mode === "view" && current && <GuestDetail guest={current} onClose={() => setSheet(null)} onState={state => setState([current.id], state)}
        onEdit={() => setSheet({ mode: "edit", id: current.id })} onDelete={() => setConfirm([current.id])} onToast={onToast} />}
      {(sheet?.mode === "add" || (sheet?.mode === "edit" && current)) && <GuestForm key={sheet.mode === "edit" ? sheet.id : `add-${sheet.name ?? ""}`} guest={current}
        name={sheet.mode === "add" ? sheet.name : undefined} onClose={() => setSheet(current ? { mode: "view", id: current.id } : null)} onSave={(guest, again) => save(guest, current?.id, again)} />}
    </dialog>

    <dialog ref={confirmRef} className={p.confirm} aria-labelledby="hapus-judul" onClose={() => setConfirm(null)}>
      {confirm && <div className={p.confirmInner}>
        <span className={p.confirmIcon}><Trash2 size={22} aria-hidden="true" /></span>
        <h2 id="hapus-judul" className={css.cardTitle}>{confirm.length > 1 ? `Hapus ${confirm.length} tamu?` : `Hapus ${guests.find(guest => guest.id === confirm[0])?.name ?? "tamu ini"}?`}</h2>
        <p className={css.muted}>Tamu yang dihapus tidak menerima pengingat lagi, dan jawaban RSVP-nya ikut terhapus.</p>
        <div className={p.confirmActions}>
          <button type="button" className={css.secondary} onClick={() => setConfirm(null)} autoFocus>Batal</button>
          <button type="button" className={p.danger} onClick={() => remove(confirm)}><Trash2 size={17} aria-hidden="true" /> Hapus</button>
        </div>
      </div>}
    </dialog>
  </>;
}

function GuestDetail({ guest, onClose, onState, onEdit, onDelete, onToast }: { guest: Guest; onClose: () => void; onState: (state: GuestState) => void; onEdit: () => void; onDelete: () => void; onToast: (text: string) => void }) {
  return <div className={p.sheetInner}>
    <header className={p.sheetHead}>
      <Avatar name={guest.name} size={48} />
      <div className={p.sheetTitle}><h2>{guest.name}</h2><p>{guest.org}</p></div>
      <button type="button" className={css.iconButton} aria-label="Tutup" onClick={onClose}><X size={22} aria-hidden="true" /></button>
    </header>
    <div className={p.sheetBody}>
      <div className={p.field}>
        <span className={p.label} id="status-tamu">Status kehadiran</span>
        <div className={p.segmented} role="radiogroup" aria-labelledby="status-tamu">
          {(Object.keys(STATE) as GuestState[]).map(key => <button key={key} type="button" role="radio" aria-checked={guest.state === key} data-tone={key} onClick={() => onState(key)}>
            {guest.state === key && <Check size={15} aria-hidden="true" />}{STATE[key].label}</button>)}
        </div>
        <small className={p.hint}>Berubah langsung. Tamu juga bisa menjawab sendiri dari undangan.</small>
      </div>
      <dl className={p.facts}>
        <div><dt>WhatsApp</dt><dd>{guest.phone}<button type="button" className={css.ghostButton} onClick={() => onToast(`Prototipe: membuka WhatsApp ke ${guest.name}`)}><MessageCircle size={16} aria-hidden="true" /> Kirim WA</button></dd></div>
        <div><dt>Kategori</dt><dd>{guest.group}</dd></div>
        <div><dt>Undangan</dt><dd>{guest.opened ?? "Belum dibuka"}</dd></div>
        {guest.note && <div><dt>Catatan</dt><dd>{guest.note}</dd></div>}
      </dl>
    </div>
    <footer className={p.sheetFoot}>
      <button type="button" className={p.dangerText} onClick={onDelete}><Trash2 size={17} aria-hidden="true" /> Hapus</button>
      <button type="button" className={css.primary} onClick={onEdit}><Pencil size={17} aria-hidden="true" /> Ubah data</button>
    </footer>
  </div>;
}

function GuestForm({ guest, name, onClose, onSave }: { guest?: Guest; name?: string; onClose: () => void; onSave: (guest: Omit<Guest, "id">, again: boolean) => void }) {
  const [values, setValues] = useState({ name: guest?.name ?? name ?? "", phone: guest?.phone ?? "", org: guest?.org ?? "", group: guest?.group ?? "Umum" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const errors = {
    name: values.name.trim() ? "" : "Isi nama tamu.",
    phone: /^(\+62|62|0)8[\d\s-]{7,14}$/.test(values.phone.trim()) ? "" : values.phone.trim() ? "Nomor belum benar. Contoh: 0812 3456 7890." : "Isi nomor WhatsApp, undangan dikirim ke nomor ini.",
  };
  const show = (key: "name" | "phone") => touched[key] && errors[key];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const again = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "again";
    setTouched({ name: true, phone: true });
    if (errors.name || errors.phone) return;
    onSave({ name: values.name.trim(), phone: values.phone.trim(), org: values.org.trim(), group: values.group, state: guest?.state ?? "pending", opened: guest?.opened, note: guest?.note }, again);
  };
  return <form className={p.sheetInner} onSubmit={submit} noValidate>
    <header className={p.sheetHead}>
      <div className={p.sheetTitle}><h2>{guest ? "Ubah data tamu" : "Tambah tamu"}</h2><p>{guest ? guest.name : "Undangan bisa dikirim setelah disimpan."}</p></div>
      <button type="button" className={css.iconButton} aria-label="Tutup" onClick={onClose}><X size={22} aria-hidden="true" /></button>
    </header>
    <div className={p.sheetBody}>
      <div className={p.field}>
        <label className={p.label} htmlFor="tamu-nama">Nama lengkap <span className={p.required}>wajib</span></label>
        <input id="tamu-nama" className={p.input} value={values.name} autoFocus placeholder="Contoh: Budi Santoso" aria-invalid={!!show("name")} aria-describedby="tamu-nama-galat"
          onChange={event => setValues({ ...values, name: event.target.value })} onBlur={() => setTouched({ ...touched, name: true })} />
        {show("name") && <small id="tamu-nama-galat" className={p.error}>{errors.name}</small>}
      </div>
      <div className={p.field}>
        <label className={p.label} htmlFor="tamu-wa">Nomor WhatsApp <span className={p.required}>wajib</span></label>
        <input id="tamu-wa" className={p.input} value={values.phone} inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" aria-invalid={!!show("phone")} aria-describedby="tamu-wa-petunjuk"
          onChange={event => setValues({ ...values, phone: event.target.value })} onBlur={() => setTouched({ ...touched, phone: true })} />
        {show("phone") ? <small id="tamu-wa-petunjuk" className={p.error}>{errors.phone}</small> : <small id="tamu-wa-petunjuk" className={p.hint}>Undangan dan pengingat dikirim ke nomor ini. Awali dengan 08 atau +62.</small>}
      </div>
      <div className={p.field}>
        <label className={p.label} htmlFor="tamu-org">Perusahaan dan jabatan</label>
        <input id="tamu-org" className={p.input} value={values.org} placeholder="Contoh: PT Sinar Abadi · Direktur" onChange={event => setValues({ ...values, org: event.target.value })} />
      </div>
      <div className={p.field}>
        <span className={p.label} id="tamu-kategori">Kategori</span>
        <div className={p.choices} role="radiogroup" aria-labelledby="tamu-kategori">
          {GROUPS.map(group => <button key={group} type="button" role="radio" aria-checked={values.group === group} onClick={() => setValues({ ...values, group })}>
            {values.group === group && <Check size={15} aria-hidden="true" />}{group}</button>)}
        </div>
        <small className={p.hint}>VIP mendapat kursi depan dan disambut panitia.</small>
      </div>
    </div>
    <footer className={p.sheetFoot}>
      {!guest && <button type="submit" value="again" className={css.secondary}>Simpan dan tambah lagi</button>}
      {guest && <button type="button" className={css.secondary} onClick={onClose}>Batal</button>}
      <button type="submit" value="save" className={css.primary}><Check size={18} aria-hidden="true" /> {guest ? "Simpan perubahan" : "Simpan tamu"}</button>
    </footer>
  </form>;
}
