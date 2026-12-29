"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useServerState } from "@/components/main-wam/panitia/api";
import { Calculator, ChevronRight, Users } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Row, RowGroup } from "@/components/main-wam/peserta/saya/Rows";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Card, EyebrowLabel, IconBox, Pill, Sheet, Text } from "@/components/main-wam/ui";
import type { TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { rolesInTeam, TEAM_ROLE_TEXT, TEAM_RUMPUN, teamRoleOf, type TeamRole } from "@/lib/main-wam/peran-tim";
import { mainWamPath } from "@/lib/routes";
import { TeamPhotoControl, TeamPhotoFrame } from "./TeamPhoto";
import css from "./kelompok.module.css";

export type KelompokView = {
  number: number;
  name: string;
  /** The team's identity from the announce deck; empty or absent before migration 202612230002. */
  tagline?: string;
  specialization?: string;
  motto?: string;
  /** The viewer (marked "kamu", and their role shown on its own card). */
  meId?: string;
  members: { id: string; name: string; department: string; role?: string }[];
  sample?: boolean;
  /** The team photo (migration 202612240001). Absent: no photo frame at all (Mode demo's sample). */
  photo?: TeamPhotoView;
};

/**
 * Kelompokku (prototipe "Rincian poin dan peran tim", layar C dan D): the team in the KV's vermilion with
 * its tagline, spesialisasi and motto, the viewer's role in the team, and the people with their role and
 * department. A role opens a sheet with the four rumpun and the roles held in this team. Every piece
 * hides itself while its data is empty (before migration 202612230002 nothing of it exists). No MBTI
 * type of anyone is shown, nor a count per rumpun.
 */
export function KelompokScreen({ group }: { group: KelompokView }) {
  const router = useRouter();
  const t = useT();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [photo, setPhoto] = useServerState(group.photo ?? null);
  const roles = rolesInTeam(group.members.map(member => member.role));
  const me = group.members.find(member => member.id === group.meId) ?? null;
  const myRole = teamRoleOf(me?.role);
  const departments = new Set(group.members.map(member => member.department.trim()).filter(Boolean)).size;
  const tagline = group.tagline?.trim() ?? "";
  const specialization = group.specialization?.trim() ?? "";
  const motto = group.motto?.trim().replace(/^["“”]+|["“”]+$/g, "") ?? "";
  const stats = [`${group.members.length} orang`, ...(departments > 0 ? [`${departments} departemen`] : [])].join(" · ");

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.team} aria-labelledby="kelompokku-nama">
          {photo && <TeamPhotoFrame number={group.number} name={group.name} url={photo.url} />}
          <p className={css.teamKicker}>Kelompok {group.number}</p>
          <h2 id="kelompokku-nama" className={css.teamName}>{group.name}</h2>
          {tagline && <p className={css.teamSub}>{tagline}</p>}
          {specialization && <p className={css.teamSpec}>Spesialisasi: {specialization}</p>}
          {motto && <p className={css.teamQuote}>&ldquo;{motto}&rdquo;</p>}
          <p className={css.teamStats}>{stats}</p>
          {group.sample && <span><Pill tone="warning">Data contoh Mode demo</Pill></span>}
        </section>

        {photo && !group.sample && <TeamPhotoControl name={group.name} photo={photo} onChanged={next => { setPhoto(next); router.refresh(); /* the frame's photos: every badge of the kelompok */ }} />}

        <RowGroup><Row icon={<Calculator />} title={t("poin.tim.link")} sub={t("poin.tim.linkSub")} href={mainWamPath.teamPoints} /></RowGroup>

        {myRole && (
          <Card className={css.mine} onClick={() => setSheetOpen(true)} aria-label={`Peranmu di tim: ${myRole}. Lihat penjelasan peran`}>
            <IconBox icon={<Users />} className={css.mineIcon} />
            <span className={css.mineText}>
              <EyebrowLabel tone="gold">Peranmu di tim</EyebrowLabel>
              <span className={css.roleName}>{myRole}</span>
              <span className={css.roleText}>{TEAM_ROLE_TEXT[myRole]}</span>
            </span>
            <ChevronRight aria-hidden className={css.mineChevron} />
          </Card>
        )}

        <section aria-labelledby="kelompokku-anggota" className={css.stack}>
          <h2 id="kelompokku-anggota" className={css.cap}>Anggota tim</h2>
          <ul className={css.list}>
            {group.members.map(member => {
              const role = teamRoleOf(member.role);
              const mine = member.id === group.meId;
              return (
                <li key={member.id} className={css.member}>
                  <Avatar name={member.name} size={40} />
                  <span className={css.memberText}>
                    <span className={css.memberName}>{member.name}{mine && <span className={css.you}> (kamu)</span>}</span>
                    {member.department && <span className={css.memberDept}>{member.department}</span>}
                  </span>
                  {role && <button type="button" className={css.roleChip} onClick={() => setSheetOpen(true)} aria-label={`${member.name}: ${role}. Lihat penjelasan peran`}>{role}</button>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {roles.length > 0 && <RolesSheet open={sheetOpen} onClose={() => setSheetOpen(false)} roles={roles} mine={myRole} />}
    </ScreenContent>
  );
}

/** Layar D: what a role is, the four rumpun, and the roles this team holds (the viewer's marked). */
function RolesSheet({ open, onClose, roles, mine }: { open: boolean; onClose: () => void; roles: TeamRole[]; mine: TeamRole | null }) {
  return (
    <Sheet open={open} onClose={onClose} title="Peran di tim">
      <div className={css.sheet}>
        <Text variant="body" color="2">Peran bukan label. Hari ini jadi Juru cerita, besok boleh jadi Eksekutor.</Text>
        <EyebrowLabel as="h3">Empat rumpun</EyebrowLabel>
        <ul className={css.quad}>
          {TEAM_RUMPUN.map(rumpun => (
            <li key={rumpun.code}>
              <b>{rumpun.code}</b>
              <strong>{rumpun.name}</strong>
              <span>{rumpun.text}</span>
            </li>
          ))}
        </ul>
        <EyebrowLabel as="h3">Peran di tim ini</EyebrowLabel>
        <dl className={css.roles}>
          {roles.map(role => (
            <div key={role} data-mine={role === mine ? "" : undefined}>
              <dt>{role}{role === mine && <span className={css.you}> (peranmu)</span>}</dt>
              <dd>{TEAM_ROLE_TEXT[role]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Sheet>
  );
}
