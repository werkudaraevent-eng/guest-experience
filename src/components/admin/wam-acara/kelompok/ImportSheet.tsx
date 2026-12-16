"use client";

import { useCallback } from "react";
import { Notice } from "@/components/ui";
import { importPlan, refuseSharedNames } from "@/lib/main-wam/admin/group-moves";
import { groupColumnLabels, groupLabel, movesOut, parseGroupPaste, type GroupPaste, type GroupPasteRow } from "@/lib/main-wam/admin/groups";
import type { AdminPerson } from "@/lib/main-wam/admin/people";
import type { MwGroup } from "@/lib/main-wam/types";
import { PasteSheet } from "@/components/admin/wam-acara/isi/PasteSheet";
import { nameOf } from "./parts";
import css from "@/components/admin/wam-acara/isi/isi.module.css";
import own from "./kelompok-admin.module.css";

/**
 * Tempel kelompok from a sheet (the same paste the pembagi kelompok writes): each row checked before
 * anything is saved, then what the save leaves: the size of every kelompok it changes, who moves, and
 * a name two kelompok would share (refused on its rows). Saved through the import's one transaction.
 */
export function ImportSheet({ groups, people, directory, busy, onSave, onClose }: {
  groups: readonly MwGroup[];
  people: readonly AdminPerson[];
  directory: ReadonlyMap<string, AdminPerson>;
  busy: boolean;
  onSave: (paste: GroupPaste) => void;
  onClose: () => void;
}) {
  const parse = useCallback((text: string) => refuseSharedNames(parseGroupPaste(text, { people, groups }), groups), [people, groups]);
  return <PasteSheet<GroupPasteRow, GroupPaste> title="Tempel kelompok"
    subtitle="Satu orang per baris. Kelompok yang ada di tempelan berisi persis orang-orang di tempelan; kelompok lain tidak berubah."
    columns={groupColumnLabels} parse={parse} busy={busy}
    example={"Kelompok\tNama kelompok\tNama karyawan\tKoordinator\n4\tKayutangan\tRani Contoh\tya\n4\tKayutangan\tSari Contoh\t"}
    heads={["Kelompok", "Nama karyawan", "Koordinator", "Catatan"]}
    cells={input => {
      const moving = movesOut(input.personId, input.number, groups);
      return [`${input.number}${input.name ? ` · ${input.name}` : ""}`, nameOf(directory, input.personId), input.coordinator ? "Ya" : "", moving ? `Pindah dari ${groupLabel(moving)}` : ""];
    }}
    summary={result => {
      const plan = importPlan(groups, result.groups);
      const warnings = plan.sizes.flatMap(item => (item.warning ? [item.warning] : []));
      return <div className={own.stack}>
        {plan.sizes.length > 0 ? <div className={own.preview}>
          {plan.sizes.map(item => <div key={item.number} className={`${own.previewRow} ${item.warning ? own.previewWarn : ""}`}>
            <strong>{groupLabel(item)}{item.isNew ? " (baru)" : ""}</strong>
            <span>{item.before} → <em>{item.after}</em> orang</span>
          </div>)}
        </div> : <p className={css.small}>Tidak ada kelompok yang berubah.</p>}
        {plan.moved > 0 && <p className={css.small}>{plan.moved} orang pindah dari kelompok lain.</p>}
        {warnings.map(warning => <Notice key={warning} tone="warning">{warning} Tetap boleh disimpan.</Notice>)}
      </div>;
    }}
    saveLabel={count => `Simpan ${count} orang`}
    onClose={onClose} onSave={onSave} />;
}
