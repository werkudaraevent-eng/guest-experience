"use client";

import { useMemo, useState } from "react";
import { Crown, UserPlus } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, List, ListRow, Pill, SectionHeader, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { applyMoves, coordinatorOf, groupNameProblem, moveLine, sizeNote } from "@/lib/main-wam/admin/group-moves";
import { groupByPerson, groupLabel, ungrouped } from "@/lib/main-wam/admin/groups";
import type { MwGroup } from "@/lib/main-wam/types";
import type { GroupPerson, GroupsBoard } from "@/lib/server/main-wam/panitia/groups";
import { errorText, PanitiaError, useOnline, usePanitiaApi, useServerState } from "./api";
import { EmptyBlock, ErrorLine } from "./parts";
import css from "./panitia.module.css";

/*
 * K09 Kelompok (KONTRAK 49): the kelompok on a phone. A list (number, name, who leads, how many), the
 * people with no kelompok yet, and one sheet that does the rest: rename a kelompok, tap a person to
 * make them koordinator or move them to another kelompok. A move shows the sizes before it is saved
 * and warns outside 5 to 7 people (never blocks). Panitia see nama panggilan and department only;
 * the rules are Admin's own (src/lib/main-wam/admin/group-moves.ts), so both say the same thing.
 */

type View = { kind: "grup"; groupId: string } | { kind: "orang"; personId: string; from: string | null };

const NAME_MAX = 40;
const GONE: GroupPerson = { id: "", name: "Bukan peserta WAM", department: "", attendee: false };

export function GroupsPanitia(props: GroupsBoard) {
  const api = usePanitiaApi();
  const toast = useToast();
  const online = useOnline();
  const [groups, setGroups] = useServerState(props.groups);
  // The sheet stays mounted with its last content, so it closes without going blank.
  const [view, setView] = useState<View | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ text: string; stale: boolean } | null>(null);

  const people = useMemo(() => new Map(props.people.map(person => [person.id, person])), [props.people]);
  const person = (id: string) => people.get(id) ?? { ...GONE, id };
  const where = useMemo(() => groupByPerson(groups), [groups]);
  const waiting = useMemo(() => ungrouped(props.people.filter(item => item.attendee), groups), [props.people, groups]);
  const outside = groups.filter(group => sizeNote(group.members.length));
  const total = groups.reduce((sum, group) => sum + group.members.length, 0);

  const group = view?.kind === "grup" ? groups.find(item => item.id === view.groupId) ?? null : null;
  const who = view?.kind === "orang" ? person(view.personId) : null;
  const current = view?.kind === "orang" ? where.get(view.personId) ?? null : null;

  const openGroup = (item: MwGroup) => { setDraft(item.name); setFailure(null); setView({ kind: "grup", groupId: item.id }); setOpen(true); };
  const openPerson = (personId: string, from: string | null) => { setTarget(null); setFailure(null); setView({ kind: "orang", personId, from }); setOpen(true); };
  const back = (from: string | null) => { setFailure(null); const item = groups.find(entry => entry.id === from); if (item) openGroup(item); else setOpen(false); };

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setFailure(null);
    try { await work(); }
    catch (error) { setFailure({ text: errorText(error), stale: error instanceof PanitiaError && (error.status === 404 || error.status === 409) }); }
    finally { setBusy(false); }
  }

  const nameProblem = group ? groupNameProblem(draft, groups, group.id) : null;
  const nameChanged = group !== null && draft.trim() !== group.name;
  const saveName = () => group && run(async () => {
    const answer = await api.renameGroup(group.id, draft.trim());
    setGroups(answer.groups);
    toast.show({ text: "Nama kelompok tersimpan", tone: "success" });
  });

  const lead = (employeeId: string | null) => current && view?.kind === "orang" && run(async () => {
    const answer = await api.setGroupCoordinator(current.id, employeeId);
    setGroups(answer.groups);
    toast.show({ text: employeeId ? `${person(view.personId).name} jadi koordinator` : "Koordinator dikosongkan", tone: "success" });
    back(view.from);
  });

  const plan = useMemo(() => (view?.kind === "orang" && target ? applyMoves(groups, [{ employeeId: view.personId, toGroupId: target }]) : null), [groups, view, target]);
  const move = () => view?.kind === "orang" && plan?.ok && run(async () => {
    const line = moveLine(groups, plan.plan.moves, id => person(id).name);
    const answer = await api.moveGroupMembers(plan.plan.moves);
    setGroups(answer.groups);
    toast.show({ text: answer.moved ? line : "Sudah di kelompok itu", tone: "success" });
    back(view.from);
  });

  if (!props.migrated) return <ScreenContent>
    <Banner tone="info" title="Kelompok belum disiapkan">Admin WAM menyiapkannya dulu. Setelah itu kelompok muncul di sini.</Banner>
  </ScreenContent>;
  if (!groups.length) return <ScreenContent>
    <EmptyBlock icon={<UserPlus />} title="Belum ada kelompok">Admin WAM mengisinya lewat halaman Kelompok di Admin.</EmptyBlock>
  </ScreenContent>;

  const close = () => { if (!busy) { setOpen(false); setFailure(null); } };
  const title = view?.kind === "grup" && group ? groupLabel(group) : who ? who.name : "Kelompok";
  const failureBanner = failure && <Banner tone="error" title={failure.text}
    action={failure.stale ? { label: "Muat ulang", onClick: () => { api.refresh(); close(); } } : undefined} />;

  return <>
    <ScreenContent>
      {!online && <Banner tone="offline" title="Tidak ada koneksi">Perubahan baru bisa disimpan saat sinyal kembali.</Banner>}
      <p className={css.help} role="status">{groups.length} kelompok, {total} orang.</p>
      {outside.length > 0 && <Banner tone="warning" title={`${outside.length} kelompok di luar 5 sampai 7 orang`}>
        {outside.map(item => `${groupLabel(item)}, ${item.members.length} orang`).join(". ")}. Tetap boleh disimpan.
      </Banner>}

      <List inset={16} label="Kelompok">
        {groups.map(item => {
          const leader = coordinatorOf(item);
          const note = sizeNote(item.members.length);
          return <ListRow key={item.id} title={groupLabel(item)} sub={leader ? `Koordinator: ${person(leader).name}` : "Belum ada koordinator"}
            value={`${item.members.length} orang`} trailing={note ? <Pill tone="warning">{note}</Pill> : undefined}
            onClick={() => openGroup(item)} spoken="ketuk untuk membuka" />;
        })}
      </List>

      {waiting.length > 0 && <section aria-labelledby="mw-tanpa-kelompok" className={css.group}>
        <SectionHeader title={<span id="mw-tanpa-kelompok">Belum punya kelompok</span>} sub={`${waiting.length} orang. Ketuk untuk memasukkan ke kelompok.`} />
        <List inset={16}>
          {waiting.map(item => <ListRow key={item.id} title={item.name} sub={item.department || undefined} onClick={() => openPerson(item.id, null)} spoken="ketuk untuk memilih kelompok" />)}
        </List>
      </section>}
    </ScreenContent>

    <Sheet open={open && view !== null} onClose={close} locked={busy} title={title}
      subtitle={who ? (who.department || undefined) : group ? `${group.members.length} orang` : undefined}
      footer={view?.kind === "grup" && group ? <>
        <Button block loading={busy} loadingLabel="Menyimpan" disabled={!nameChanged || !!nameProblem} onClick={saveName}>Simpan nama</Button>
        <Button block variant="text" onClick={close} disabled={busy}>Tutup</Button>
      </> : view?.kind === "orang" ? <>
        <Button block loading={busy} loadingLabel="Memindahkan" disabled={!plan?.ok || !target} onClick={move}>{current ? "Pindahkan" : "Masukkan"}</Button>
        <Button block variant="text" onClick={() => back(view.from)} disabled={busy}>{view.from ? "Kembali" : "Batal"}</Button>
      </> : undefined}>
      <div className={css.sheetBody}>
        {failureBanner}
        {view?.kind === "grup" && group && <>
          <TextField label="Nama kelompok" value={draft} onChange={event => { setDraft(event.target.value); setFailure(null); }} maxLength={NAME_MAX} showCount countMax={NAME_MAX}
            autoComplete="off" enterKeyHint="done" error={nameChanged ? nameProblem ?? undefined : undefined} />
          <div className={css.group} role="group" aria-labelledby="mw-anggota">
            <span id="mw-anggota" className={css.groupLabel}>Anggota</span>
            {group.members.length === 0
              ? <p className={css.help}>Belum ada anggota.</p>
              : <List inset={16}>
                {[...group.members].sort((a, b) => Number(b.coordinator) - Number(a.coordinator) || person(a.employeeId).name.localeCompare(person(b.employeeId).name, "id")).map(member => {
                  const item = person(member.employeeId);
                  return <ListRow key={member.employeeId} title={item.name} sub={item.department || undefined}
                    trailing={member.coordinator ? <Pill tone="primary" icon={<Crown />}>Koordinator</Pill> : undefined}
                    onClick={() => openPerson(member.employeeId, group.id)} spoken="ketuk untuk memindahkan atau menjadikan koordinator" />;
                })}
              </List>}
          </div>
        </>}

        {view?.kind === "orang" && who && <>
          <p className={css.help}>{current ? `Sekarang di ${groupLabel(current)}.` : "Belum punya kelompok."}</p>
          {current && <Button block variant="tonal" icon={<Crown />} loading={busy} loadingLabel="Menyimpan" onClick={() => lead(coordinatorOf(current) === view.personId ? null : view.personId)}>
            {coordinatorOf(current) === view.personId ? "Kosongkan koordinator" : `Jadikan koordinator ${groupLabel(current)}`}
          </Button>}
          <fieldset className={css.radios}>
            <legend>{current ? "Pindahkan ke" : "Masukkan ke"}</legend>
            {groups.filter(item => item.id !== current?.id).map(item => {
              const after = item.members.length + 1;
              return <label key={item.id} className={css.radio}>
                <input className={css.radioInput} type="radio" name="tujuan" value={item.id} checked={target === item.id} onChange={() => { setTarget(item.id); setFailure(null); }} />
                <span className={css.radioText}>
                  <span className={css.radioTitle}>{groupLabel(item)}</span>
                  <span className={css.radioSub}>{`${item.members.length} orang, jadi ${after}`}</span>
                </span>
                <span className={css.radioMark} aria-hidden />
              </label>;
            })}
          </fieldset>
          {plan && !plan.ok && <ErrorLine>{plan.error}</ErrorLine>}
          {plan?.ok && <div className={css.group} role="status">
            <p className={css.help}>{moveLine(groups, plan.plan.moves, id => person(id).name)}.</p>
            {plan.plan.lostCoordinators.length > 0 && <Banner tone="info" title={`${who.name} koordinator ${current ? groupLabel(current) : ""}`}>Setelah pindah, kelompok itu belum punya koordinator.</Banner>}
            {plan.plan.warnings.length > 0 && <Banner tone="warning" title="Ukuran di luar 5 sampai 7">{plan.plan.warnings.join(" ")} Tetap boleh disimpan.</Banner>}
          </div>}
        </>}
      </div>
    </Sheet>
  </>;
}
