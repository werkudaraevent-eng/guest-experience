"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ClipboardPaste } from "lucide-react";
import { ConsoleButton, PageHeader, SearchField, type Crumb } from "@/components/console";
import { Notice } from "@/components/ui";
import { MessageLine, useRun, Waiting, type Message } from "@/components/admin/wam-acara/isi/fields";
import { SheetError } from "@/components/admin/wam-acara/isi/Sheet";
import { coordinatorOf, findPeopleWithGroup, groupStats, GROUP_SIZE, sizeNote, type Move } from "@/lib/main-wam/admin/group-moves";
import { groupLabel, ungrouped, type GroupIdentity, type GroupPaste } from "@/lib/main-wam/admin/groups";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import type { MwGroup } from "@/lib/main-wam/types";
import { httpApi, type KelompokApi, type TeamPhotos } from "./api";
import { ImportSheet } from "./ImportSheet";
import { MembersSheet } from "./MembersSheet";
import { MoveSheet } from "./MoveSheet";
import { byName, KelompokSkeleton, nameOf, SizeCell, ToastLine, useToastLine } from "./parts";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./kelompok-admin.module.css";

/*
 * Admin WAM 2026 → Kelompok (KONTRAK 49): the kelompok of the event, each with its name (fixed: shown, never renamed here),
 * its size against 5 to 7 (a warning, never a block), its koordinator and its people. Admin moves one person, several, or swaps two,
 * says who leads, looks a person up across kelompok, puts people without a kelompok into one, and pastes a whole sheet.
 * Every action saves by itself and the page shows what the server answers (the whole list again); a short message at the bottom
 * says what changed. The same rules as the server run before the request (applyMoves), so what the preview says is what is saved.
 * A kelompok's sheet also holds its tagline, spesialisasi and motto, and each member's role (migration 202612230002).
 */

/** `photos`: every kelompok's photo (migration 202612240001); null while it waits; absent: no photo section (older previews). */
export type KelompokData = { groups: MwGroup[]; people: AdminPerson[]; migrated: boolean; photos?: TeamPhotos | null };

type MoveState = { people: AdminPerson[]; target?: string; swap?: boolean } | null;
export type KelompokPreviewSheet = "anggota" | "pindah" | "massal" | "tukar" | "impor";

export function KelompokAdmin({ initial, crumbs, title = "Kelompok", api = httpApi, previewSheet, previewToast, previewError, previewQuery = "", previewRefreshing = false }: {
  initial: KelompokData; crumbs: readonly Crumb[]; title?: string;
  /** What is asked of the server; the dev preview and the tests give a copy in memory. */
  api?: KelompokApi;
  /** Dev preview only: a sheet open at first, a message shown, a search typed, the list being read again. */
  previewSheet?: KelompokPreviewSheet; previewToast?: string; previewError?: string; previewQuery?: string; previewRefreshing?: boolean;
}) {
  const { people, migrated } = initial;
  const [groups, setGroups] = useState(initial.groups);
  const [photos, setPhotos] = useState(initial.photos);
  const directory = useMemo(() => new Map(people.map(person => [person.id, person])), [people]);
  const [message, setMessageState] = useState<Message>(previewError ? { tone: "error", text: previewError } : null);
  const [toast, say] = useToastLine(3500, previewToast ?? null);
  // A save that worked is a short message at the bottom; a refusal stays on the page (and in the open sheet) until the next action.
  const setMessage = (next: Message) => { if (next?.tone === "success") { setMessageState(null); say(next.text); } else setMessageState(next); };
  const { busy, run } = useRun(setMessage);
  const [refreshing, setRefreshing] = useState(previewRefreshing);
  const [query, setQuery] = useState(previewQuery);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [membersId, setMembersId] = useState<string | null>(() => previewSheet === "anggota" ? initial.groups[2]?.id ?? null : null);
  const [moveSheet, setMoveSheet] = useState<MoveState>(() => {
    const members = (number: number) => initial.groups[number - 1]?.members.map(member => people.find(person => person.id === member.employeeId)).filter((person): person is AdminPerson => !!person) ?? [];
    if (previewSheet === "pindah") return { people: members(3).slice(1, 2), target: initial.groups[4]?.id };
    if (previewSheet === "tukar") return { people: members(3).slice(1, 2), target: initial.groups[4]?.id, swap: true };
    if (previewSheet === "massal") return { people: members(3).slice(1, 4), target: initial.groups[0]?.id };
    return null;
  });
  const [importOpen, setImportOpen] = useState(previewSheet === "impor");

  const stats = useMemo(() => groupStats(groups, people), [groups, people]);
  const outside = useMemo(() => groups.filter(group => group.members.length < GROUP_SIZE.min || group.members.length > GROUP_SIZE.max), [groups]);
  const waiting = useMemo(() => ungrouped(people, groups).sort(byName), [people, groups]);
  const found = useMemo(() => findPeopleWithGroup(people, groups, query), [people, groups, query]);
  const membersGroup = groups.find(group => group.id === membersId) ?? null;

  /** After a refusal the page may be out of date (another admin moved someone): read the list again, the table shows its skeleton meanwhile. */
  async function refresh() {
    setRefreshing(true);
    try { setGroups(await api.reload()); } catch { /* the message already says the save did not work */ } finally { setRefreshing(false); }
  }

  async function lead(group: MwGroup, employeeId: string | null) {
    await run(`koordinator-${group.id}`, async () => {
      setGroups(await api.coordinator(group.id, employeeId));
      return employeeId ? `${nameOf(directory, employeeId)} jadi koordinator ${groupLabel(group)}.` : `${groupLabel(group)} belum punya koordinator.`;
    }, () => void refresh());
  }
  async function identity(group: MwGroup, input: GroupIdentity) {
    await run(`identitas-${group.id}`, async () => {
      setGroups(await api.identity(group.id, input));
      return `Identitas ${groupLabel(group)} tersimpan.`;
    });
  }
  async function role(group: MwGroup, employeeId: string, value: string) {
    await run(`peran-${employeeId}`, async () => {
      setGroups(await api.role(group.id, employeeId, value));
      return value ? `${nameOf(directory, employeeId)} jadi ${value}.` : `Peran ${nameOf(directory, employeeId)} dikosongkan.`;
    });
  }
  async function photoUpload(group: MwGroup, file: File) {
    await run(`foto-${group.id}`, async () => { setPhotos(await api.photoUpload(group.id, file)); return `Foto ${groupLabel(group)} tersimpan.`; });
  }
  async function photoReset(group: MwGroup) {
    await run(`foto-${group.id}`, async () => { setPhotos(await api.photoReset(group.id)); return `Jatah ganti foto ${groupLabel(group)} kembali 2 kali.`; });
  }
  async function photoRemove(group: MwGroup) {
    await run(`foto-${group.id}`, async () => { setPhotos(await api.photoRemove(group.id)); return `Foto ${groupLabel(group)} dihapus.`; });
  }
  async function move(moves: Move[], summary: string) {
    const ok = await run("pindah", async () => {
      const answer = await api.move(moves);
      setGroups(answer.groups);
      setPicked(new Set());
      setAssign({});
      return answer.moved ? `${summary}.` : "Semuanya sudah di kelompok itu.";
    }, () => void refresh());
    if (ok) setMoveSheet(null);
  }
  async function importPaste(paste: GroupPaste) {
    const ok = await run("impor", async () => {
      setGroups(await api.importGroups(paste.groups));
      return `${paste.groups.length} kelompok tersimpan dari tempelan.`;
    }, () => void refresh());
    if (ok) setImportOpen(false);
  }
  function putIn(person: AdminPerson) {
    const to = groups.find(group => group.id === assign[person.id]);
    if (to) void move([{ employeeId: person.id, toGroupId: to.id }], `${person.fullName} masuk ke ${groupLabel(to)}`);
  }
  const toggle = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const pickedPeople = people.filter(person => picked.has(person.id)).sort(byName);
  const working = busy !== null;

  const personRow = (person: AdminPerson, tail: ReactNode, className = own.result) => <li key={person.id} className={className}>
    <label className={own.checkbox}>
      <input type="checkbox" checked={picked.has(person.id)} onChange={() => toggle(person.id)} aria-label={`Pilih ${person.fullName}`} />
    </label>
    <span className={own.who}><strong>{person.fullName}</strong>{person.department && <small>{person.department}</small>}</span>
    {tail}
  </li>;

  return <SheetError.Provider value={message?.tone === "error" ? message.text : null}><div className={css.page}>
    <PageHeader crumbs={crumbs} title={title}
      subtitle="6 kelompok x 10 orang (toleransi 9 sampai 11 orang, Intern di luar kelompok). Atur koordinator opsional dan pindahkan peserta. Nama kelompok tetap."
      actions={<ConsoleButton variant="primary" icon={<ClipboardPaste size={18} aria-hidden />} disabled={!migrated || working} onClick={() => setImportOpen(true)}>Tempel kelompok</ConsoleButton>} />
    {!migrated && <Waiting what="Kelompok" />}
    <MessageLine message={message} />

    {migrated && groups.length === 0 && !refreshing ? <div className={css.empty}>
      <h2>Belum ada kelompok</h2>
      <p>Tempel daftar kelompok dari Excel: kelompok dibuat dan diisi sekaligus, dan pratinjaunya muncul sebelum disimpan.</p>
      <div className={css.emptyActions}><ConsoleButton variant="primary" onClick={() => setImportOpen(true)}>Tempel kelompok</ConsoleButton></div>
    </div> : <>
      <ul className={own.stats} aria-label="Ringkasan kelompok">
        <li><strong>{stats.groups}</strong> kelompok</li>
        <li><strong>{stats.placed}</strong> orang punya kelompok</li>
        <li className={stats.withoutGroup ? own.statWarn : undefined}><strong>{stats.withoutGroup}</strong> belum punya kelompok</li>
        <li className={stats.outOfRange ? own.statWarn : undefined}><strong>{stats.outOfRange}</strong> di luar {GROUP_SIZE.min} sampai {GROUP_SIZE.max} orang</li>
        <li><strong>{stats.groups - stats.withoutCoordinator}</strong> sudah punya koordinator</li>
      </ul>
      {outside.length > 0 && <Notice tone="warning">{outside.map(group => `${groupLabel(group)} ${group.members.length} orang`).join(", ")}. Ukuran yang diinginkan {GROUP_SIZE.min} sampai {GROUP_SIZE.max} orang; ini peringatan saja, tetap bisa disimpan.</Notice>}

      <section className={own.finder} aria-labelledby="kelompok-cari">
        <div className={css.sectionHead}><h2 id="kelompok-cari">Cari peserta</h2></div>
        <SearchField label="Cari peserta" placeholder="Ketik nama atau departemen" value={query} onChange={setQuery} />
        {query.trim() !== "" && (found.length > 0
          ? <ul className={own.results} aria-label="Hasil pencarian">
            {found.map(({ person, group }) => personRow(person, <>
              <span className={own.where}>{group ? groupLabel(group) : "Belum punya kelompok"}</span>
              <ConsoleButton disabled={working} onClick={() => setMoveSheet({ people: [person] })} aria-label={`Pindahkan ${person.fullName}`}>{group ? "Pindahkan" : "Masukkan"}</ConsoleButton>
            </>))}
          </ul>
          : <p className={own.noResult}>Tidak ada peserta yang cocok dengan pencarian itu.</p>)}
      </section>

      <section className={css.section} aria-labelledby="kelompok-daftar">
        <div className={css.sectionHead}><h2 id="kelompok-daftar">Daftar kelompok</h2></div>
        {refreshing ? <KelompokSkeleton /> : <div className={own.tableWrap}>
          <table className={own.table}>
            <caption className={own.srOnly}>Kelompok, nama, jumlah anggota, dan koordinator</caption>
            <thead><tr><th scope="col">No</th><th scope="col">Nama kelompok</th><th scope="col">Anggota</th><th scope="col">Koordinator</th><th scope="col"><span className={own.srOnly}>Aksi</span></th></tr></thead>
            <tbody>{groups.map(group => {
              const leader = coordinatorOf(group);
              return <tr key={group.id} className={own.row}>
                <th scope="row" className={own.number}><span className={own.srOnly}>Kelompok </span>{group.number}</th>
                <td className={own.nameCell}><strong>{group.name}</strong></td>
                <td className={own.cellSize} data-label="Anggota"><SizeCell size={group.members.length} /></td>
                <td className={own.cellCoord} data-label="Koordinator">
                  <div className={own.coordinator}>{leader ? <span>{nameOf(directory, leader)}</span> : <span className={own.noCoordinator}>Belum ada koordinator</span>}</div>
                </td>
                <td className={own.cellAction}><ConsoleButton disabled={!migrated} onClick={() => setMembersId(group.id)} aria-label={`Lihat anggota ${groupLabel(group)}`}>Lihat anggota</ConsoleButton></td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
      </section>

      <section className={css.section} aria-labelledby="kelompok-tanpa">
        <div className={css.sectionHead}><h2 id="kelompok-tanpa">Belum punya kelompok{waiting.length > 0 && <span className={own.count}> {waiting.length} orang</span>}</h2></div>
        {waiting.length === 0 ? <p className={own.noResult}>Semua peserta aktif sudah punya kelompok.</p>
          : <ul className={own.results} aria-label="Peserta tanpa kelompok">
            {waiting.map(person => {
              const to = groups.find(group => group.id === assign[person.id]);
              const after = to ? to.members.length + 1 : 0;
              return personRow(person, <>
                <span className={own.assign}>
                  <select className="select" aria-label={`Kelompok untuk ${person.fullName}`} value={assign[person.id] ?? ""} onChange={event => setAssign(current => ({ ...current, [person.id]: event.target.value }))}>
                    <option value="">Pilih kelompok</option>
                    {groups.map(group => <option key={group.id} value={group.id}>{groupLabel(group)} · {group.members.length} orang</option>)}
                  </select>
                  {to && <span className={css.hint}>Jadi {after} orang{sizeNote(after) ? `. ${sizeNote(after)}.` : "."}</span>}
                </span>
                <ConsoleButton variant="primary" disabled={!to || working} onClick={() => putIn(person)} aria-label={`Masukkan ${person.fullName} ke kelompok`}>Masukkan</ConsoleButton>
              </>, own.person);
            })}
          </ul>}
      </section>
    </>}

    {pickedPeople.length > 0 && <div className={own.bulk} role="region" aria-label="Orang yang dipilih">
      <strong>{pickedPeople.length} orang dipilih</strong>
      <div className={own.bulkActions}>
        <ConsoleButton variant="primary" disabled={working} onClick={() => setMoveSheet({ people: pickedPeople })}>Pindahkan ke kelompok</ConsoleButton>
        <ConsoleButton disabled={working} onClick={() => setPicked(new Set())}>Kosongkan pilihan</ConsoleButton>
      </div>
    </div>}

    {membersGroup && <MembersSheet key={membersGroup.id} group={membersGroup} directory={directory} busy={busy} onClose={() => setMembersId(null)}
      onCoordinator={employeeId => void lead(membersGroup, employeeId)}
      onMove={chosen => setMoveSheet({ people: chosen })}
      onIdentity={input => void identity(membersGroup, input)} onRole={(employeeId, value) => void role(membersGroup, employeeId, value)}
      photo={photos === undefined ? undefined : photos === null ? null : photos[membersGroup.id] ?? null}
      onPhotoUpload={file => void photoUpload(membersGroup, file)} onPhotoReset={() => void photoReset(membersGroup)} onPhotoRemove={() => void photoRemove(membersGroup)} />}
    {moveSheet && <MoveSheet key={moveSheet.people.map(person => person.id).join()} people={moveSheet.people} groups={groups} directory={directory} busy={busy === "pindah"}
      initialTarget={moveSheet.target} initialSwap={moveSheet.swap} onClose={() => { setMoveSheet(null); setMessageState(null); }} onMove={(moves, summary) => void move(moves, summary)} />}
    {importOpen && <ImportSheet groups={groups} people={people} directory={directory} busy={busy === "impor"} onClose={() => { setImportOpen(false); setMessageState(null); }} onSave={paste => void importPaste(paste)} />}
    <ToastLine text={toast} />
  </div></SheetError.Provider>;
}
