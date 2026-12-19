"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, List, ListRow, Pill, SrOnly, TextField, useToast } from "@/components/main-wam/ui";
import { coordinatorOf, findPeopleWithGroup, GROUP_SIZE, reverseMoves, sizeNote, sizeSummary } from "@/lib/main-wam/admin/group-moves";
import { groupByPerson, ungrouped } from "@/lib/main-wam/admin/groups";
import type { MwGroup } from "@/lib/main-wam/types";
import type { GroupPerson, GroupsBoard } from "@/lib/server/main-wam/panitia/groups";
import { errorText, useOnline, usePanitiaApi, useServerState } from "./api";
import { CoordinatorSheet, GroupNo, GroupSheet, MoveSheet, RenameSheet, UngroupedSheet, type MovedResult } from "./GroupSheets";
import { EmptyBlock } from "./parts";
import css from "./panitia.module.css";

/*
 * K09 Kelompok (KONTRAK 49), laid out as FigCraft batch 6a (p01 to p12): the kelompok as a list (number, name, who
 * leads, how many), a search across every kelompok, "Belum punya kelompok" at the end, and the rest in sheets over it:
 * a kelompok (Atur koordinator, Ganti nama, its people with Pindahkan), then Pindahkan with its sizes before and after,
 * Tukar dengan when a size would leave 5 to 7, and a question before anything is saved. Every change says what it did in
 * a toast with Batalkan for a few seconds (put back through the same API; nothing is stored). Panitia see nama panggilan
 * and department only; the rules are Admin's own (src/lib/main-wam/admin/group-moves.ts), so both say the same thing.
 */

const GONE: GroupPerson = { id: "", name: "Bukan peserta WAM", department: "", attendee: false };

/** A sheet that keeps what it last showed while it closes. */
function useSheet<T>() {
  const [value, setValue] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  return { value, open: open && value !== null, show: (next: T) => { setValue(next); setOpen(true); }, hide: () => setOpen(false) };
}

export function GroupsPanitia(props: GroupsBoard) {
  const api = usePanitiaApi();
  const toast = useToast();
  const online = useOnline();
  const [groups, setGroups] = useServerState(props.groups);
  const [query, setQuery] = useState("");
  const detail = useSheet<string>();
  const rename = useSheet<string>();
  const lead = useSheet<string>();
  const move = useSheet<string>();
  const waiting = useSheet<true>();

  const people = useMemo(() => new Map(props.people.map(person => [person.id, person])), [props.people]);
  const person = (id: string) => people.get(id) ?? { ...GONE, id };
  const unplaced = useMemo(() => ungrouped(props.people.filter(item => item.attendee), groups), [props.people, groups]);
  const outside = groups.filter(group => sizeNote(group.members.length));
  const total = groups.reduce((sum, group) => sum + group.members.length, 0);
  const found = useMemo(() => findPeopleWithGroup(props.people.map(item => ({ id: item.id, fullName: item.name, name: item.name, department: item.department })), groups, query), [props.people, groups, query]);
  const group = (id: string | null) => groups.find(item => item.id === id) ?? null;

  /** "Batalkan" for a few seconds; what it does is put the change back through the same API. */
  const told = (text: string, undo: (() => Promise<void>) | null) => toast.show({
    text, tone: "success",
    action: undo ? {
      label: "Batalkan",
      onAction: () => { undo().then(() => toast.show({ text: "Dibatalkan", tone: "success" }), error => toast.show({ text: errorText(error), tone: "error" })); },
    } : undefined,
  });

  const renamed = (answer: { groups: MwGroup[] }, before: MwGroup, name: string) => {
    setGroups(answer.groups);
    rename.hide();
    told(`Nama kelompok jadi ${name}`, async () => { setGroups((await api.renameGroup(before.id, before.name)).groups); });
  };
  const led = (answer: { groups: MwGroup[] }, before: MwGroup, employeeId: string | null) => {
    setGroups(answer.groups);
    lead.hide();
    const previous = coordinatorOf(before);
    told(employeeId ? `${person(employeeId).name} jadi koordinator ${before.name}` : "Koordinator dikosongkan", async () => { setGroups((await api.setGroupCoordinator(before.id, previous)).groups); });
  };
  const moved = ({ before, moves, answer, lost, swapped }: MovedResult) => {
    setGroups(answer.groups);
    move.hide();
    waiting.hide();
    const nameOf = (id: string) => answer.groups.find(item => item.id === id)?.name ?? "";
    const [first, second] = moves;
    const wasIn = before.some(item => item.members.some(member => member.employeeId === first.employeeId));
    const text = !answer.moved ? "Sudah di kelompok itu"
      : swapped ? `Ditukar. ${person(first.employeeId).name} sekarang di ${nameOf(first.toGroupId)}, ${person(second.employeeId).name} di ${nameOf(second.toGroupId)}.`
      : wasIn ? `Dipindahkan. ${person(first.employeeId).name} sekarang di ${nameOf(first.toGroupId)}.`
      : `${person(first.employeeId).name} masuk ke ${nameOf(first.toGroupId)}.`;
    const back = answer.moved ? reverseMoves(before, moves) : null;
    told(text, back ? async () => {
      let undone = (await api.moveGroupMembers(back)).groups;
      // A koordinator who moved out leads their kelompok again once they are back.
      for (const item of lost) undone = (await api.setGroupCoordinator(item.groupId, item.employeeId)).groups;
      setGroups(undone);
    } : null);
  };

  if (!props.migrated) return <ScreenContent>
    <Banner tone="info" title="Kelompok belum disiapkan">Admin WAM menyiapkannya dulu. Setelah itu kelompok muncul di sini.</Banner>
  </ScreenContent>;
  if (!groups.length) return <ScreenContent>
    <EmptyBlock icon={<UserPlus />} title="Belum ada kelompok">Admin WAM mengisinya lewat halaman Kelompok di Admin.</EmptyBlock>
  </ScreenContent>;

  const searching = query.trim() !== "";
  const summary = sizeSummary(groups);

  return <>
    <ScreenContent>
      {!online && <Banner tone="offline" title="Tidak ada koneksi">Perubahan baru bisa disimpan saat sinyal kembali.</Banner>}
      <TextField label={<SrOnly>Cari peserta</SrOnly>} className={css.noLabel} search icon={<Search />} placeholder="Cari peserta di semua kelompok" type="search" enterKeyHint="search" autoComplete="off"
        value={query} onChange={event => setQuery(event.target.value)} />

      {searching ? <>
        <p className={css.help} role="status">{found.length ? `${found.length} orang cocok dengan ${query.trim()}.` : `Tidak ada yang cocok dengan ${query.trim()}.`}</p>
        {found.length > 0 && <List inset={68} label="Hasil pencarian">
          {found.map(({ person: item, group: home }) => <ListRow key={item.id} leading={<Avatar name={item.name} />} title={item.name} sub={item.department || undefined}
            trailing={home ? <span className={css.groupLine}><GroupNo number={home.number} />{home.name}</span> : <Pill tone="warning">Belum punya kelompok</Pill>}
            onClick={() => (home ? detail.show(home.id) : move.show(item.id))} chevron={false} />)}
        </List>}
      </> : <>
        <div className={css.sizeRow}>
          <span role="status">{groups.length} kelompok · {total} peserta</span>
          {summary && <Pill tone={outside.length ? "warning" : "success"}>{summary}</Pill>}
        </div>
        {outside.length > 0 && <Banner tone="warning" title={`${outside.length} kelompok di luar ${GROUP_SIZE.min} sampai ${GROUP_SIZE.max} orang`}>
          {outside.map(item => `${item.name}, ${item.members.length} orang`).join(". ")}. Tetap boleh disimpan.
        </Banner>}

        <List label="Kelompok">
          {groups.map(item => {
            const leader = coordinatorOf(item);
            return <ListRow key={item.id} leading={<GroupNo number={item.number} />} title={item.name} sub={leader ? `Koordinator: ${person(leader).name}` : "Belum ada koordinator"}
              trailing={<Pill tone={sizeNote(item.members.length) ? "warning" : "success"}>{item.members.length} orang</Pill>} onClick={() => detail.show(item.id)} />;
          })}
        </List>
        <List inset={16}>
          <ListRow title="Belum punya kelompok" sub={unplaced.length ? "Ketuk untuk memasukkan ke kelompok" : "Semua peserta sudah masuk kelompok"}
            trailing={<Pill tone={unplaced.length ? "warning" : "neutral"}>{unplaced.length} orang</Pill>} onClick={unplaced.length ? () => waiting.show(true) : undefined} />
        </List>
      </>}
    </ScreenContent>

    <GroupSheet open={detail.open} group={group(detail.value)} person={person} onClose={detail.hide}
      onRename={() => detail.value && rename.show(detail.value)} onLead={() => detail.value && lead.show(detail.value)} onMove={id => move.show(id)} />
    <RenameSheet open={rename.open} group={group(rename.value)} groups={groups} api={api} onClose={rename.hide} onSaved={renamed} />
    <CoordinatorSheet open={lead.open} group={group(lead.value)} person={person} api={api} onClose={lead.hide} onSaved={led} />
    <MoveSheet open={move.open} personId={move.value} groups={groups} person={person} api={api} onClose={move.hide} onMoved={moved} />
    <UngroupedSheet open={waiting.open} people={unplaced} onClose={waiting.hide} onPick={id => move.show(id)} />
  </>;
}
