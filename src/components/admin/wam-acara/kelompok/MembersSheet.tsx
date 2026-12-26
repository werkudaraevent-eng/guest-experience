"use client";

import { useMemo, useState } from "react";
import { ConsoleButton, Pill } from "@/components/console";
import { Notice } from "@/components/ui";
import { described, Field } from "@/components/admin/wam-acara/isi/fields";
import { Sheet } from "@/components/admin/wam-acara/isi/Sheet";
import { coordinatorOf, sizeNote } from "@/lib/main-wam/admin/group-moves";
import { groupLabel, type GroupIdentity } from "@/lib/main-wam/admin/groups";
import { TEAM_ROLES, teamRoleOf } from "@/lib/main-wam/peran-tim";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import type { MwGroup } from "@/lib/main-wam/types";
import type { TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { PhotoSection } from "./PhotoSection";
import { byName, nameOf } from "./parts";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./kelompok-admin.module.css";

/**
 * The people of one kelompok: the koordinator first, then by name. Each row can be made koordinator or
 * moved; ticking several moves them to one kelompok. Closing it saves nothing: every action saves by itself.
 * Above the people, the team's identity (tagline, spesialisasi, motto; the name stays fixed) and, per person,
 * their role in the team, saved as soon as it is picked. Both wait for migration 202612230002 (the kelompok
 * then has no identity fields at all), and the sheet says so instead of offering a save that cannot work.
 */
export function MembersSheet({ group, directory, busy, onClose, onCoordinator, onMove, onIdentity, onRole, photo, onPhotoUpload, onPhotoReset, onPhotoRemove }: {
  group: MwGroup;
  directory: ReadonlyMap<string, AdminPerson>;
  busy: string | null;
  onClose: () => void;
  /** employeeId, or null to leave the kelompok without one. */
  onCoordinator: (employeeId: string | null) => void;
  onMove: (people: AdminPerson[]) => void;
  onIdentity: (input: GroupIdentity) => void;
  onRole: (employeeId: string, role: string) => void;
  /** The team photo (migration 202612240001): null while it waits for the migration; absent: no photo section. */
  photo?: TeamPhotoView | null;
  onPhotoUpload?: (file: File) => void;
  onPhotoReset?: () => void;
  onPhotoRemove?: () => void;
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const ready = group.tagline !== undefined;
  const [draft, setDraft] = useState<GroupIdentity>({ tagline: group.tagline ?? "", specialization: group.specialization ?? "", motto: group.motto ?? "" });
  const changed = draft.tagline !== (group.tagline ?? "") || draft.specialization !== (group.specialization ?? "") || draft.motto !== (group.motto ?? "");
  const field = (key: keyof GroupIdentity) => (event: { target: { value: string } }) => setDraft(current => ({ ...current, [key]: event.target.value }));
  const leader = coordinatorOf(group);
  const rows = useMemo(() => {
    const known = group.members.map(member => ({ member, person: directory.get(member.employeeId) ?? { id: member.employeeId, fullName: nameOf(directory, member.employeeId), name: "", department: "" } }));
    return known.sort((a, b) => Number(b.member.coordinator) - Number(a.member.coordinator) || byName(a.person, b.person));
  }, [group.members, directory]);
  const size = group.members.length;
  const note = sizeNote(size);
  const toggle = (id: string) => setPicked(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const chosen = rows.filter(row => picked.has(row.person.id)).map(row => row.person);

  return <Sheet title={groupLabel(group)} wide busy={false} onClose={onClose}
    subtitle={<>{size} orang{note ? `, ${note.toLowerCase()}` : ""} · {leader ? `Koordinator: ${nameOf(directory, leader)}` : "Belum ada koordinator"}</>}
    footer={<>
      <span className={css.push}>{chosen.length > 0 ? <ConsoleButton variant="primary" disabled={busy !== null} onClick={() => onMove(chosen)}>Pindahkan {chosen.length} orang</ConsoleButton> : <span className={css.small}>Centang beberapa orang untuk memindahkan sekaligus.</span>}</span>
      <ConsoleButton onClick={onClose}>Tutup</ConsoleButton>
    </>}>
    {photo !== undefined && <PhotoSection groupId={group.id} number={group.number} label={groupLabel(group)} photo={photo} busy={busy}
      onUpload={file => onPhotoUpload?.(file)} onReset={() => onPhotoReset?.()} onRemove={() => onPhotoRemove?.()} />}
    <section className={own.identity} aria-labelledby={`identitas-${group.id}`}>
      <h3 id={`identitas-${group.id}`} className={own.identityTitle}>Identitas tim</h3>
      {!ready && <Notice tone="warning">Tagline, spesialisasi, motto, dan peran baru bisa disimpan setelah migrasi 202612230002 dijalankan.</Notice>}
      <div className={own.identityFields}>
        <Field id={`tagline-${group.id}`} label="Tagline" optional hint="Contoh: The Solution Engineers">
          <input className="input" {...described(`tagline-${group.id}`, undefined, true)} value={draft.tagline} maxLength={80} autoComplete="off" disabled={!ready} onChange={field("tagline")} />
        </Field>
        <Field id={`spesialisasi-${group.id}`} label="Spesialisasi" optional>
          <input className="input" id={`spesialisasi-${group.id}`} value={draft.specialization} maxLength={80} autoComplete="off" disabled={!ready} onChange={field("specialization")} />
        </Field>
        <Field id={`motto-${group.id}`} label="Motto" optional hint="Tanpa tanda kutip, aplikasi menambahkannya.">
          <input className="input" {...described(`motto-${group.id}`, undefined, true)} value={draft.motto} maxLength={120} autoComplete="off" disabled={!ready} onChange={field("motto")} />
        </Field>
      </div>
      <div><ConsoleButton variant="primary" disabled={!ready || !changed || busy !== null} onClick={() => onIdentity(draft)}>Simpan identitas tim</ConsoleButton></div>
    </section>

    {size === 0 ? <div className={css.empty}><h3>Belum ada anggota</h3><p>Pindahkan orang ke sini dari kelompok lain, atau dari daftar Belum punya kelompok.</p></div>
      : <ul className={own.members} aria-label={`Anggota ${groupLabel(group)}`}>
        {rows.map(({ member, person }) => <li key={person.id} className={own.member}>
          <label className={own.checkbox}>
            <input type="checkbox" checked={picked.has(person.id)} onChange={() => toggle(person.id)} aria-label={`Pilih ${person.fullName}`} />
          </label>
          <span className={own.who}>
            <strong>{person.fullName} {member.coordinator && <Pill tone="blue">Koordinator</Pill>}</strong>
            {person.department && <small>{person.department}</small>}
          </span>
          <span className={own.role}>
            <label className={own.srOnly} htmlFor={`peran-${person.id}`}>Peran {person.fullName}</label>
            <select id={`peran-${person.id}`} className="select" disabled={!ready || busy !== null}
              value={teamRoleOf(member.teamRole) ?? ""} onChange={event => onRole(person.id, event.target.value)}>
              <option value="">Belum ada peran</option>
              {TEAM_ROLES.map(role => <option key={role} value={role}>{role}</option>)}
            </select>
          </span>
          <span className={own.memberActions}>
            {member.coordinator
              ? <button type="button" className={css.textButton} disabled={busy !== null} onClick={() => onCoordinator(null)} aria-label={`Kosongkan koordinator ${person.fullName}`}>Bukan koordinator</button>
              : <button type="button" className={css.textButton} disabled={busy !== null} onClick={() => onCoordinator(person.id)} aria-label={`Jadikan ${person.fullName} koordinator`}>Jadikan koordinator</button>}
            <button type="button" className={css.textButton} disabled={busy !== null} onClick={() => onMove([person])} aria-label={`Pindahkan ${person.fullName}`}>Pindahkan</button>
          </span>
        </li>)}
      </ul>}
  </Sheet>;
}
