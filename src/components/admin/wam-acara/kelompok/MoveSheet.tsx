"use client";

import { useId, useMemo, useState } from "react";
import { ConsoleButton } from "@/components/console";
import { Notice } from "@/components/ui";
import { described, Field, SwitchRow } from "@/components/admin/wam-acara/isi/fields";
import { Sheet } from "@/components/admin/wam-acara/isi/Sheet";
import { applyMoves, moveLine, swapMoves, type Move } from "@/lib/main-wam/admin/group-moves";
import { groupByPerson, groupLabel } from "@/lib/main-wam/admin/groups";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import type { MwGroup } from "@/lib/main-wam/types";
import { byName, nameOf } from "./parts";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./kelompok-admin.module.css";

/**
 * Pindahkan: one person or several to one kelompok. It says what the move does before it is made: the
 * size of each kelompok before and after (outside 5 to 7 is a warning, not a block), a koordinator
 * who leaves, and, for one person, "Tukar dengan" someone of the other kelompok so both sizes stay.
 * The preview is the same function the server applies, so it cannot disagree with what is saved.
 */
export function MoveSheet({ people, groups, directory, busy, onClose, onMove, initialTarget = "", initialSwap = false }: {
  people: readonly AdminPerson[];
  groups: readonly MwGroup[];
  directory: ReadonlyMap<string, AdminPerson>;
  busy: boolean;
  onClose: () => void;
  onMove: (moves: Move[], summary: string) => void;
  /** Dev preview only: the sheet opens with a kelompok chosen, and Tukar on. */
  initialTarget?: string;
  initialSwap?: boolean;
}) {
  const id = useId();
  const single = people.length === 1 ? people[0] : null;
  const where = useMemo(() => groupByPerson(groups), [groups]);
  const from = single ? where.get(single.id) ?? null : null;
  const [target, setTarget] = useState(initialTarget);
  const [swapOn, setSwapOn] = useState(initialSwap);
  const [swapWith, setSwapWith] = useState("");
  const targetGroup = groups.find(group => group.id === target) ?? null;
  const canSwap = !!single && !!from && !!targetGroup && targetGroup.id !== from.id && targetGroup.members.length > 0;
  const swapping = swapOn && canSwap;

  const moves = useMemo<Move[]>(() => {
    if (!targetGroup) return [];
    if (swapping) return swapWith ? swapMoves(groups, single!.id, swapWith) ?? [] : [];
    return people.map(person => ({ employeeId: person.id, toGroupId: targetGroup.id }));
  }, [groups, people, single, swapWith, swapping, targetGroup]);
  const result = useMemo(() => applyMoves(groups, moves), [groups, moves]);
  const plan = result.ok ? result.plan : null;
  const nothingToDo = !!targetGroup && moves.length > 0 && !!plan && plan.moves.length === 0;
  const waitingForSwap = swapping && !swapWith;
  const ready = !!plan && plan.moves.length > 0 && !busy;
  const name = (personId: string) => nameOf(directory, personId);
  const summary = !plan || !plan.moves.length ? ""
    : swapping ? plan.moves.map(move => moveLine(groups, [move], name)).join(" dan ")
      : moveLine(groups, plan.moves, name);

  const title = single ? `Pindahkan ${single.fullName}` : `Pindahkan ${people.length} orang`;
  const subtitle = single
    ? (from ? `Sekarang di ${groupLabel(from)}` : "Belum punya kelompok")
    : `${[...people].sort(byName).slice(0, 3).map(person => person.fullName).join(", ")}${people.length > 3 ? `, dan ${people.length - 3} lainnya` : ""}`;
  const label = swapping ? "Tukar" : single ? "Pindahkan" : `Pindahkan ${plan?.moves.length ?? people.length} orang`;

  return <Sheet title={title} subtitle={subtitle} busy={busy} onClose={onClose} onSubmit={() => ready && plan && onMove(plan.moves, summary)}
    footer={<>
      <ConsoleButton disabled={busy} onClick={onClose}>Batal</ConsoleButton>
      <ConsoleButton type="submit" variant="primary" disabled={!ready}>{busy ? "Memindahkan…" : label}</ConsoleButton>
    </>}>
    <div className={css.group}>
      <Field id={`${id}-target`} label="Pindah ke">
        <select className="select" {...described(`${id}-target`)} value={target} onChange={event => { setTarget(event.target.value); setSwapWith(""); }}>
          <option value="">Pilih kelompok</option>
          {groups.filter(group => !(single && from?.id === group.id)).map(group => <option key={group.id} value={group.id}>{groupLabel(group)} · {group.members.length} orang</option>)}
        </select>
      </Field>
      {canSwap && <>
        <SwitchRow title="Tukar dengan satu anggota" sub="Ukuran kedua kelompok tetap sama." checked={swapOn} onChange={checked => { setSwapOn(checked); setSwapWith(""); }} />
        {swapOn && <Field id={`${id}-swap`} label={`Tukar dengan (anggota ${groupLabel(targetGroup!)})`}>
          <select className="select" {...described(`${id}-swap`)} value={swapWith} onChange={event => setSwapWith(event.target.value)}>
            <option value="">Pilih anggota</option>
            {targetGroup!.members.map(member => directory.get(member.employeeId)).filter((person): person is AdminPerson => !!person).sort(byName)
              .map(person => <option key={person.id} value={person.id}>{person.fullName}{person.department ? ` · ${person.department}` : ""}</option>)}
          </select>
        </Field>}
      </>}
    </div>

    {nothingToDo && <Notice tone="info" role="status">{single ? `${single.fullName} sudah di kelompok itu.` : "Semuanya sudah di kelompok itu."}</Notice>}
    {waitingForSwap && <p className={css.small}>Pilih siapa yang bertukar tempat.</p>}
    {plan && plan.moves.length > 0 && <div className={own.stack} aria-live="polite">
      <div className={own.preview}>
        {plan.sizes.map(item => <div key={item.group.id} className={`${own.previewRow} ${item.warning ? own.previewWarn : ""}`}>
          <strong>{groupLabel(item.group)}</strong>
          <span>{item.before} → <em>{item.after}</em> orang</span>
        </div>)}
      </div>
      {plan.warnings.map(warning => <Notice key={warning} tone="warning">{warning} Tetap boleh disimpan.</Notice>)}
      {plan.lostCoordinators.map(lost => {
        const group = groups.find(item => item.id === lost.groupId)!;
        return <Notice key={lost.employeeId} tone="info">{name(lost.employeeId)} koordinator {groupLabel(group)}. Setelah pindah, kelompok itu belum punya koordinator.</Notice>;
      })}
      <p className={own.confirmLine}>{summary}</p>
    </div>}
  </Sheet>;
}
