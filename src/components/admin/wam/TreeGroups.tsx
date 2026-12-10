"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Plus, Search, Trash2, X } from "lucide-react";
import { Notice } from "@/components/ui";
import { ConsoleButton } from "@/components/console";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { groupId, matchNames, SESSION_GROUPS_MOST, type SessionGroup, type SessionGroups } from "@/lib/pra-wam/session-groups";
import { praWamGroupsApi, upAlbumPath } from "@/lib/routes";
import css from "./tree-admin.module.css";
import own from "./tree-songs.module.css";

type Choice = { id: string; title: string; startsAt: string | null; status: string };
type Person = { id: string; name: string; unit: string; fullName?: string };
/** The full name from Data karyawan, with the call name after it when it differs. */
const label = (person: Person) => person.fullName && person.fullName !== person.name ? `${person.fullName} (${person.name})` : person.name;
const when = (iso: string | null) => iso ? new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)) : "Belum ada jam";
const same = (a: SessionGroups, b: SessionGroups) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Admin Pra WAM → Christmas Tree Lighting → Kelompok sesi (10 Dec 2026): groups without a wheel. Each group has a name,
 * a jobdesk, an optional dresscode of its own and its people (searched, or pasted as a list of names from Excel). One
 * dresscode for everyone, the Wishing Corner album and the sessions; Umumkan shows every participant their group.
 */
export function TreeGroups({ initial, sessions, people, onSaved }: { initial: SessionGroups; sessions: readonly Choice[]; people: readonly Person[]; onSaved?: (value: SessionGroups) => void }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error" | "warning"; text: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const changed = !same(draft, saved);
  const byId = useMemo(() => new Map(people.map(person => [person.id, person])), [people]);
  const groupOf = useMemo(() => { const map = new Map<string, string>(); for (const group of draft.groups) for (const id of group.memberIds) map.set(id, group.id); return map; }, [draft.groups]);
  const placed = groupOf.size;
  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? sessions.filter(item => !draft.sessionIds.includes(item.id) && words.every(word => item.title.toLowerCase().includes(word))).slice(0, 8) : [];
  }, [query, sessions, draft.sessionIds]);
  const update = (change: (current: SessionGroups) => SessionGroups) => { setDraft(change); setMessage(null); };
  const setGroup = (id: string, patch: Partial<SessionGroup>) => update(current => ({ ...current, groups: current.groups.map(group => group.id === id ? { ...group, ...patch } : group) }));
  /** Adds people to a group, taking them out of any other group first. */
  const addTo = (id: string, ids: string[]) => update(current => ({ ...current, groups: current.groups.map(group => group.id === id
    ? { ...group, memberIds: [...group.memberIds, ...ids.filter(person => !group.memberIds.includes(person))] }
    : { ...group, memberIds: group.memberIds.filter(person => !ids.includes(person)) }) }));

  async function save(announced: boolean) {
    const blank = draft.groups.findIndex(group => !group.name.trim());
    if (blank >= 0) { setMessage({ tone: "error", text: `Kelompok ${blank + 1} belum punya nama.` }); return; }
    if (announced && !draft.sessionIds.length) { setMessage({ tone: "error", text: "Pilih sesinya dulu sebelum mengumumkan." }); return; }
    if (announced && !saved.announced && !(await confirm({ title: "Umumkan kelompok?", body: `Semua peserta sesi yang dipilih langsung melihat kelompok, jobdesk, dan teman satu kelompoknya. ${placed} orang sudah masuk kelompok.`, confirmLabel: "Umumkan" }))) return;
    setBusy(true); setMessage(null);
    try {
      const result = await adminRequest<SessionGroups>(praWamGroupsApi, { method: "PUT", body: JSON.stringify({ ...draft, announced }) });
      if (result.data) { setSaved(result.data); setDraft(result.data); onSaved?.(result.data); }
      setMessage({ tone: "success", text: result.message });
    } catch (error) { setMessage({ tone: "error", text: errorMessage(error) }); }
    finally { setBusy(false); }
  }
  async function removeGroup(group: SessionGroup) {
    if ((group.memberIds.length || group.jobdesk.trim()) && !(await confirm({ title: `Hapus ${group.name.trim() || "kelompok ini"}?`, body: `${group.memberIds.length} orang di dalamnya keluar dari kelompok setelah disimpan.`, confirmLabel: "Hapus", danger: true }))) return;
    update(current => ({ ...current, groups: current.groups.filter(item => item.id !== group.id) }));
  }

  return <div className="stack">
    {confirmDialog}
    <div aria-live="polite">{message && <Notice tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>{message.text}</Notice>}</div>
    {changed && !message && <p className={css.unsaved}>Ada perubahan yang belum disimpan.</p>}
    <Notice tone={saved.announced ? "success" : "info"}>{saved.announced
      ? <><strong>Sudah diumumkan.</strong> Peserta melihat kelompoknya di detail sesi. Perubahan langsung terlihat setelah disimpan.</>
      : <><strong>Belum diumumkan.</strong> Peserta melihat &ldquo;Kelompok segera diumumkan&rdquo; dan dresscode. {placed} dari {people.length} orang sudah masuk kelompok.</>}</Notice>
    <div className={css.grid}>
      <section className={css.panel} aria-labelledby="kelompok-daftar">
        <h2 id="kelompok-daftar" className={css.h}>Kelompok <span className={css.count}>{draft.groups.length}/{SESSION_GROUPS_MOST}</span></h2>
        <p className={css.hint}>Isi nama, jobdesk, dan anggota tiap kelompok. Anggota bisa dicari satu per satu atau ditempel sebagai daftar nama dari Excel (satu nama per baris). Satu orang hanya di satu kelompok.</p>
        {draft.groups.length === 0 && <p className={own.empty}>Belum ada kelompok. Tambahkan kelompok pertama.</p>}
        <ol className={own.songs}>{draft.groups.map((group, index) => <GroupEditor key={group.id} group={group} index={index} busy={busy} people={people} byId={byId} groupOf={groupOf} groups={draft.groups}
          onChange={patch => setGroup(group.id, patch)} onAdd={ids => addTo(group.id, ids)} onRemove={() => { void removeGroup(group); }} onWarn={text => setMessage({ tone: "warning", text })} />)}</ol>
        <button type="button" className={css.add} disabled={busy || draft.groups.length >= SESSION_GROUPS_MOST}
          onClick={() => update(current => ({ ...current, groups: [...current.groups, { id: groupId(current.groups.map(group => group.id)), name: `Kelompok ${current.groups.length + 1}`, jobdesk: "", dresscode: "", memberIds: [] }] }))}><Plus aria-hidden />Tambah kelompok</button>
      </section>

      <div className="stack">
        <section className={css.panel} aria-labelledby="kelompok-umum">
          <h2 id="kelompok-umum" className={css.h}>Untuk semua</h2>
          <label className={own.label}><span>Dresscode <span className={own.optional}>tampil walau kelompok belum diumumkan</span></span>
            <textarea className="input" rows={3} maxLength={400} value={draft.dresscode} placeholder="Misalnya: merah atau hijau, aksen emas" disabled={busy} onChange={event => update(current => ({ ...current, dresscode: event.target.value }))} /></label>
          <label className={own.label}><span>Album Wishing Corner <span className={own.optional}>tombol Kirim harapan &amp; foto; kosongkan untuk menyembunyikan</span></span>
            <input className="input" value={draft.album} maxLength={32} placeholder="ctl" disabled={busy} onChange={event => update(current => ({ ...current, album: event.target.value.trim().toLowerCase() }))} /></label>
          {draft.album && <p className={css.hint}>Membuka {upAlbumPath(draft.album)}</p>}
        </section>
        <section className={css.panel} aria-labelledby="kelompok-sesi">
          <h2 id="kelompok-sesi" className={css.h}>Tampil di sesi</h2>
          <p className={css.hint}>Kelompok tampil di detail sesi ini. Buat sesinya dulu di Kelola acara kalau belum ada.</p>
          {draft.sessionIds.length > 0 && <ul className={css.list}>{draft.sessionIds.map(id => {
            const session = sessions.find(item => item.id === id);
            return <li key={id}><CalendarDays aria-hidden /><span><strong>{session?.title ?? "Sesi tidak ditemukan"}</strong><small>{session ? when(session.startsAt) : "Mungkin sudah dihapus"}</small></span>
              <ConsoleButton className={css.danger} disabled={busy} onClick={() => update(current => ({ ...current, sessionIds: current.sessionIds.filter(item => item !== id) }))}>Lepas</ConsoleButton></li>;
          })}</ul>}
          <label className={css.search}><span className="sr-only">Cari sesi</span><Search aria-hidden />
            <input className="input" type="search" value={query} placeholder="Cari judul sesi" disabled={busy || draft.sessionIds.length >= 20} onChange={event => setQuery(event.target.value)} /></label>
          {found.length > 0 && <ul className={css.list}>{found.map(item => <li key={item.id}>
            <button type="button" className={css.pick} disabled={busy} onClick={() => { update(current => ({ ...current, sessionIds: [...current.sessionIds, item.id] })); setQuery(""); }}>
              <CalendarDays aria-hidden /><span><strong>{item.title}</strong><small>{when(item.startsAt)}{item.status === "draf" ? " · draf" : ""}</small></span><em>Pilih</em>
            </button></li>)}</ul>}
        </section>
        <ConsoleButton disabled={busy || !changed} onClick={() => { void save(saved.announced); }}>{busy ? "Menyimpan…" : "Simpan"}</ConsoleButton>
        {saved.announced
          ? <ConsoleButton className={css.danger} disabled={busy} onClick={() => { void save(false); }}>Sembunyikan lagi</ConsoleButton>
          : <ConsoleButton variant="primary" disabled={busy || !draft.groups.length} onClick={() => { void save(true); }}>Simpan dan umumkan</ConsoleButton>}
      </div>
    </div>
  </div>;
}

function GroupEditor({ group, index, busy, people, byId, groupOf, groups, onChange, onAdd, onRemove, onWarn }: {
  group: SessionGroup; index: number; busy: boolean; people: readonly Person[]; byId: Map<string, Person>; groupOf: Map<string, string>; groups: readonly SessionGroup[];
  onChange: (patch: Partial<SessionGroup>) => void; onAdd: (ids: string[]) => void; onRemove: () => void; onWarn: (text: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [paste, setPaste] = useState<string | null>(null);
  const nameOfGroup = (id: string | undefined) => groups.find(item => item.id === id)?.name || "kelompok lain";
  const hits = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? people.filter(person => !group.memberIds.includes(person.id) && words.every(word => `${person.fullName ?? ""} ${person.name} ${person.unit}`.toLowerCase().includes(word))).slice(0, 6) : [];
  }, [search, people, group.memberIds]);
  function addPasted() {
    const { ids, missing } = matchNames(paste ?? "", people.flatMap(person => [{ id: person.id, name: person.fullName ?? person.name }, { id: person.id, name: person.name }]));
    const moved = ids.filter(id => groupOf.has(id) && groupOf.get(id) !== group.id).length;
    onAdd(ids); setPaste(null);
    const notes = [`${ids.length} orang ditambahkan.`];
    if (moved) notes.push(`${moved} di antaranya dipindah dari kelompok lain.`);
    if (missing.length) notes.push(`Tidak ditemukan (cek ejaan atau tambah lewat cari): ${missing.slice(0, 12).join(", ")}${missing.length > 12 ? `, dan ${missing.length - 12} lagi` : ""}.`);
    onWarn(notes.join(" "));
  }
  return <li className={own.song}>
    <div className={own.songHead}>
      <span className={own.number} aria-hidden>{index + 1}</span>
      <button type="button" className={css.trash} disabled={busy} aria-label={`Hapus ${group.name || `kelompok ${index + 1}`}`} title="Hapus kelompok" onClick={onRemove}><Trash2 size={18} aria-hidden /></button>
    </div>
    <div className={own.fields}>
      <label className={own.label}><span>Nama kelompok</span><input className="input" value={group.name} maxLength={60} disabled={busy} onChange={event => onChange({ name: event.target.value })} /></label>
      <label className={own.label}><span>Dresscode kelompok <span className={own.optional}>opsional, menggantikan dresscode umum</span></span><input className="input" value={group.dresscode} maxLength={400} disabled={busy} onChange={event => onChange({ dresscode: event.target.value })} /></label>
    </div>
    <label className={own.label}><span>Jobdesk</span>
      <textarea className="input" rows={4} maxLength={1000} value={group.jobdesk} placeholder="Satu tugas per baris" disabled={busy} onChange={event => onChange({ jobdesk: event.target.value })} /></label>
    <div className={own.label}><span>Anggota <span className={own.optional}>{group.memberIds.length} orang</span></span>
      {group.memberIds.length > 0 && <ul className={own.chips}>{group.memberIds.map(id => <li key={id}>
        <span>{byId.get(id) ? label(byId.get(id) as Person) : "Orang tidak ditemukan"}</span>
        <button type="button" disabled={busy} aria-label={`Keluarkan ${byId.get(id)?.name ?? "orang ini"}`} onClick={() => onChange({ memberIds: group.memberIds.filter(item => item !== id) })}><X size={14} aria-hidden /></button>
      </li>)}</ul>}
      <label className={css.search}><span className="sr-only">Cari orang untuk {group.name}</span><Search aria-hidden />
        <input className="input" type="search" value={search} placeholder="Cari nama atau unit" disabled={busy} onChange={event => setSearch(event.target.value)} /></label>
      {hits.length > 0 && <ul className={css.list}>{hits.map(person => <li key={person.id}>
        <button type="button" className={css.pick} disabled={busy} onClick={() => { onAdd([person.id]); setSearch(""); }}>
          <span><strong>{label(person)}</strong><small>{[person.unit, groupOf.has(person.id) ? `sekarang di ${nameOfGroup(groupOf.get(person.id))}` : ""].filter(Boolean).join(" · ") || "Belum di kelompok"}</small></span><em>{groupOf.has(person.id) ? "Pindahkan" : "Tambah"}</em>
        </button></li>)}</ul>}
      {paste === null
        ? <button type="button" className={css.add} disabled={busy} onClick={() => setPaste("")}><Plus aria-hidden />Tempel daftar nama</button>
        : <div className="stack">
          <textarea className="input" rows={5} value={paste} placeholder="Satu nama lengkap per baris, bisa ditempel dari Excel" aria-label={`Daftar nama untuk ${group.name}`} disabled={busy} onChange={event => setPaste(event.target.value)} />
          <div className={own.moves}><ConsoleButton variant="primary" disabled={busy || !paste.trim()} onClick={addPasted}>Tambahkan</ConsoleButton><ConsoleButton disabled={busy} onClick={() => setPaste(null)}>Batal</ConsoleButton></div>
        </div>}
    </div>
  </li>;
}
