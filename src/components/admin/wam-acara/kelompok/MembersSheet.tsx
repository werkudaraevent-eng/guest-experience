"use client";

import { useMemo, useState } from "react";
import { ConsoleButton, Pill } from "@/components/console";
import { Sheet } from "@/components/admin/wam-acara/isi/Sheet";
import { coordinatorOf, sizeNote } from "@/lib/main-wam/admin/group-moves";
import { groupLabel } from "@/lib/main-wam/admin/groups";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import type { MwGroup } from "@/lib/main-wam/types";
import { byName, nameOf } from "./parts";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./kelompok-admin.module.css";

/**
 * The people of one kelompok: the koordinator first, then by name. Each row can be made koordinator or
 * moved; ticking several moves them to one kelompok. Closing it saves nothing: every action saves by itself.
 */
export function MembersSheet({ group, directory, busy, onClose, onCoordinator, onMove }: {
  group: MwGroup;
  directory: ReadonlyMap<string, AdminPerson>;
  busy: string | null;
  onClose: () => void;
  /** employeeId, or null to leave the kelompok without one. */
  onCoordinator: (employeeId: string | null) => void;
  onMove: (people: AdminPerson[]) => void;
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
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
