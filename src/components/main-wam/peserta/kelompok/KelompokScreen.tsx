"use client";

import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, GroupBadge, Pill } from "@/components/main-wam/ui";
import css from "../v2.module.css";

export type KelompokView = {
  number: number;
  name: string;
  members: { id: string; name: string; department: string }[];
  sample?: boolean;
};

/** Kelompokku (FigCraft halaman 18): 6 kelompok x 10 orang, tanpa koordinator. */
export function KelompokScreen({ group }: { group: KelompokView }) {
  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.heroCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <GroupBadge number={group.number} size="l" label={`Kelompok ${group.number}`} />
            <div>
              <p className={css.kicker}>KELOMPOK {group.number}</p>
              <h2 className={css.title}>{group.name}</h2>
            </div>
          </div>
          <p className={css.body}>{group.members.length} anggota · Semua peran setara tanpa koordinator.</p>
          {group.sample && <Pill tone="warning">Data contoh Mode demo</Pill>}
        </section>

        <div className={css.stack}>
          {group.members.map(member => (
            <div key={member.id} className={css.row}>
              <Avatar name={member.name} size={40} />
              <div className={css.rowText}>
                <span className={css.rowTitle}>{member.name}</span>
                <span className={css.rowSub}>{member.department}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ScreenContent>
  );
}
