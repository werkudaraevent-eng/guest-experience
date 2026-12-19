"use client";

import { useId, useMemo, useState } from "react";
import { Crown } from "lucide-react";
import { Avatar, Banner, Button, ConfirmDialog, List, Pill, Sheet, SrOnly, TextField } from "@/components/main-wam/ui";
import { applyMoves, coordinatorOf, GROUP_SIZE, groupNameProblem, moveLine, sizeNote, type Move } from "@/lib/main-wam/admin/group-moves";
import { groupByPerson } from "@/lib/main-wam/admin/groups";
import type { MwGroup } from "@/lib/main-wam/types";
import type { GroupPerson } from "@/lib/server/main-wam/panitia/groups";
import { errorText, PanitiaError, type GroupsAnswer, type GroupsMoveAnswer, type PanitiaApi } from "./api";
import { ErrorLine } from "./parts";
import css from "./panitia.module.css";

/*
 * The sheets of K09 Kelompok (KONTRAK 49), over the list: a kelompok (koordinator, Ganti nama, its people with
 * Pindahkan), Ganti nama, Atur koordinator, Pindahkan (pick the kelompok, then Tukar dengan when a size would
 * leave 5 to 7, then a question before anything is saved), and the people with no kelompok. Each sheet saves
 * through the API it is given and reports back; the list owns the kelompok and the "Batalkan" toasts.
 * A refusal stays inside the sheet in the server's words; "Muat ulang" when the kelompok changed meanwhile.
 */

export type Lookup = (id: string) => GroupPerson;

/** Which kelompok sizes a move leaves, and the way each is said (green inside 5 to 7, amber outside). */
const sizeTone = (size: number) => (sizeNote(size) ? "warning" as const : "success" as const);

/** The number of a kelompok, in a circle (read aloud as "Kelompok 3"). */
export function GroupNo({ number, large }: { number: number; large?: boolean }) {
  return <span className={`${css.groupNo} ${large ? css.groupNoLg : ""}`}><span aria-hidden>{number}</span><SrOnly>Kelompok {number}</SrOnly></span>;
}

function useOpenedFor(open: boolean, key: string | null, reset: () => void) {
  const [openedFor, setOpenedFor] = useState<string | null>(open ? key : null);
  const opening = open ? key : null;
  if (opening !== openedFor) { setOpenedFor(opening); if (opening) reset(); }
}

function useFailure(api: PanitiaApi, close: () => void) {
  const [failure, setFailure] = useState<{ text: string; stale: boolean } | null>(null);
  const banner = failure && <Banner tone="error" title={failure.text}
    action={failure.stale ? { label: "Muat ulang", onClick: () => { api.refresh(); close(); } } : undefined} />;
  const fail = (error: unknown) => setFailure({ text: errorText(error), stale: error instanceof PanitiaError && (error.status === 404 || error.status === 409) });
  return { banner, fail, clear: () => setFailure(null) };
}

/* ── A kelompok ───────────────────────────────────────────────────────────────────────────────── */

export function GroupSheet({ open, group, person, onClose, onRename, onLead, onMove }: {
  open: boolean;
  group: MwGroup | null;
  person: Lookup;
  onClose: () => void;
  onRename: () => void;
  onLead: () => void;
  onMove: (personId: string) => void;
}) {
  if (!group) return <Sheet open={false} onClose={onClose} title="Kelompok"><div /></Sheet>;
  const leader = coordinatorOf(group);
  const size = group.members.length;
  const members = [...group.members].sort((a, b) => Number(b.coordinator) - Number(a.coordinator) || person(a.employeeId).name.localeCompare(person(b.employeeId).name, "id"));
  return <Sheet open={open} onClose={onClose} title={group.name} kicker={`Kelompok ${group.number}`}>
    <div className={css.sheetBody}>
      <div className={css.sizeRow}>
        <GroupNo number={group.number} large />
        <Pill tone={sizeTone(size)}>{size} orang</Pill>
        {sizeNote(size) && <span>{sizeNote(size)}. Tetap boleh disimpan.</span>}
      </div>
      <div className={css.leadCard}>
        <span className={css.leadText}>
          <span className={css.leadLabel}>Koordinator</span>
          <span className={css.leadName}>{leader ? person(leader).name : "Belum ada koordinator"}</span>
        </span>
        <Button variant="text" size="m" onClick={onLead} disabled={size === 0}>Atur koordinator</Button>
      </div>
      <Button block variant="secondary" onClick={onRename}>Ganti nama</Button>
      <div className={css.group} role="group" aria-labelledby={`mw-anggota-${group.id}`}>
        <span id={`mw-anggota-${group.id}`} className={css.groupLabel}>Anggota</span>
        {size === 0
          ? <p className={css.help}>Belum ada anggota.</p>
          : <List inset={16}>
            {members.map(member => {
              const item = person(member.employeeId);
              return <div key={member.employeeId} className={css.memberRow}>
                <Avatar name={item.name} />
                <span className={css.memberText}>
                  <span className={css.memberName}>{item.name}</span>
                  <span className={css.memberSub}>{item.department}</span>
                </span>
                <span className={css.memberTrail}>
                  {member.coordinator && <Pill tone="primary" icon={<Crown />}>Koordinator</Pill>}
                  <Button variant="text" size="m" aria-label={`Pindahkan ${item.name}`} onClick={() => onMove(member.employeeId)}>Pindahkan</Button>
                </span>
              </div>;
            })}
          </List>}
      </div>
    </div>
  </Sheet>;
}

/* ── Ganti nama ───────────────────────────────────────────────────────────────────────────────── */

export function RenameSheet({ open, group, groups, api, onClose, onSaved }: {
  open: boolean;
  group: MwGroup | null;
  groups: MwGroup[];
  api: PanitiaApi;
  onClose: () => void;
  onSaved: (answer: GroupsAnswer, before: MwGroup, name: string) => void;
}) {
  const [draft, setDraft] = useState(group?.name ?? "");
  const [busy, setBusy] = useState(false);
  const { banner, fail, clear } = useFailure(api, onClose);
  useOpenedFor(open, group?.id ?? null, () => { setDraft(group?.name ?? ""); clear(); });
  const name = draft.trim();
  const problem = group ? groupNameProblem(name, groups, group.id) : null;
  const changed = group !== null && name !== group.name;
  const save = async () => {
    if (!group || !changed || problem || busy) return;
    setBusy(true);
    clear();
    try { onSaved(await api.renameGroup(group.id, name), group, name); }
    catch (error) { fail(error); }
    finally { setBusy(false); }
  };
  return <Sheet open={open && group !== null} onClose={onClose} locked={busy} title="Ganti nama kelompok" subtitle={group ? `Kelompok ${group.number}` : undefined}
    footer={<>
      <Button block loading={busy} loadingLabel="Menyimpan" disabled={!changed || !!problem} onClick={save}>Simpan</Button>
      <Button block variant="text" onClick={onClose} disabled={busy}>Batal</Button>
    </>}>
    <div className={css.sheetBody}>
      {banner}
      <TextField label="Nama kelompok" value={draft} onChange={event => { setDraft(event.target.value); clear(); }} maxLength={40} showCount countMax={40}
        help="Harus beda dari kelompok lain." error={changed ? problem ?? undefined : undefined} autoComplete="off" enterKeyHint="done"
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void save(); } }} />
    </div>
  </Sheet>;
}

/* ── Atur koordinator ─────────────────────────────────────────────────────────────────────────── */

export function CoordinatorSheet({ open, group, person, api, onClose, onSaved }: {
  open: boolean;
  group: MwGroup | null;
  person: Lookup;
  api: PanitiaApi;
  onClose: () => void;
  onSaved: (answer: GroupsAnswer, before: MwGroup, employeeId: string | null) => void;
}) {
  const name = useId();
  const [chosen, setChosen] = useState<string | null>(group ? coordinatorOf(group) : null);
  const [busy, setBusy] = useState(false);
  const { banner, fail, clear } = useFailure(api, onClose);
  useOpenedFor(open, group?.id ?? null, () => { setChosen(group ? coordinatorOf(group) : null); clear(); });
  const current = group ? coordinatorOf(group) : null;
  const save = async (employeeId: string | null) => {
    if (!group || busy) return;
    setBusy(true);
    clear();
    try { onSaved(await api.setGroupCoordinator(group.id, employeeId), group, employeeId); }
    catch (error) { fail(error); }
    finally { setBusy(false); }
  };
  const members = group ? [...group.members].sort((a, b) => person(a.employeeId).name.localeCompare(person(b.employeeId).name, "id")) : [];
  return <Sheet open={open && group !== null} onClose={onClose} locked={busy} title={group ? `Koordinator ${group.name}` : "Koordinator"}
    footer={<>
      <Button block loading={busy} loadingLabel="Menyimpan" disabled={!chosen || chosen === current} onClick={() => save(chosen)}>Simpan koordinator</Button>
      {current && <Button block variant="text" onClick={() => save(null)} disabled={busy}>Kosongkan koordinator</Button>}
    </>}>
    <div className={css.sheetBody}>
      {banner}
      <p className={css.help}>Pilih satu anggota. Satu kelompok punya satu koordinator.</p>
      <fieldset className={css.radios}>
        <legend><SrOnly>Anggota</SrOnly></legend>
        {members.map(member => {
          const item = person(member.employeeId);
          return <label key={member.employeeId} className={css.radio}>
            <input className={css.radioInput} type="radio" name={name} value={member.employeeId} checked={chosen === member.employeeId} onChange={() => { setChosen(member.employeeId); clear(); }} />
            <Avatar name={item.name} />
            <span className={css.radioText}><span className={css.radioTitle}>{item.name}</span><span className={css.radioSub}>{item.department}</span></span>
            <span className={css.radioMark} aria-hidden />
          </label>;
        })}
      </fieldset>
      <p className={css.help}>Koordinator yang dipindah ke kelompok lain tidak lagi jadi koordinator.</p>
    </div>
  </Sheet>;
}

/* ── Pindahkan ────────────────────────────────────────────────────────────────────────────────── */

export type MovedResult = { before: MwGroup[]; moves: Move[]; answer: GroupsMoveAnswer; lost: { groupId: string; employeeId: string }[]; swapped: boolean };

export function MoveSheet({ open, personId, groups, person, api, onClose, onMoved }: {
  open: boolean;
  personId: string | null;
  groups: MwGroup[];
  person: Lookup;
  api: PanitiaApi;
  onClose: () => void;
  onMoved: (result: MovedResult) => void;
}) {
  const name = useId();
  const [target, setTarget] = useState<string | null>(null);
  const [partner, setPartner] = useState<string | null>(null);
  const [step, setStep] = useState<"tujuan" | "tukar">("tujuan");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { banner, fail, clear } = useFailure(api, onClose);
  useOpenedFor(open, personId, () => { setTarget(null); setPartner(null); setStep("tujuan"); setConfirming(false); clear(); });

  const who = personId ? person(personId) : null;
  const current = useMemo(() => (personId ? groupByPerson(groups).get(personId) ?? null : null), [groups, personId]);
  const goal = groups.find(item => item.id === target) ?? null;
  const swapping = step === "tukar" && partner !== null && current !== null;
  const plain = useMemo(() => (personId && target ? applyMoves(groups, [{ employeeId: personId, toGroupId: target }]) : null), [groups, personId, target]);
  // With a swap, the partner goes the other way: into the kelompok the person leaves.
  const plan = useMemo(() => {
    if (!personId || !target) return null;
    const list: Move[] = [{ employeeId: personId, toGroupId: target }];
    if (step === "tukar" && partner && current) list.push({ employeeId: partner, toGroupId: current.id });
    return applyMoves(groups, list);
  }, [groups, personId, target, partner, step, current]);
  const verb = current ? "Pindahkan" : "Masukkan";

  const next = () => {
    if (!plain?.ok) return;
    // A size that would leave 5 to 7 offers a swap first; otherwise straight to the question.
    if (current && plain.plan.warnings.length > 0) { setPartner(null); setStep("tukar"); } else setConfirming(true);
  };
  const save = async () => {
    if (!plan?.ok || busy) return;
    setBusy(true);
    clear();
    try {
      const answer = await api.moveGroupMembers(plan.plan.moves);
      onMoved({ before: groups, moves: plan.plan.moves, answer, lost: plan.plan.lostCoordinators, swapped: swapping });
    } catch (error) { setConfirming(false); fail(error); }
    finally { setBusy(false); }
  };

  const note = plain?.ok
    ? plain.plan.warnings.length
      ? `${plain.plan.warnings.join(" ")} Tetap boleh disimpan.`
      : `${plain.plan.sizes.map(item => `${item.group.name} jadi ${item.after} orang.`).join(" ")} ${plain.plan.sizes.length > 1 ? "Keduanya" : "Ini"} masih di ${GROUP_SIZE.min} sampai ${GROUP_SIZE.max}.`
    : null;
  const partnerName = partner ? person(partner).name : "";
  const question = plan?.ok && who ? [
    `${moveLine(groups, plain?.ok ? plain.plan.moves : [], id => person(id).name)}.`,
    swapping && current ? `${partnerName} ikut pindah ke ${current.name}.` : null,
    plan.plan.lostCoordinators.some(item => item.employeeId === personId) && current ? `${who.name} koordinator ${current.name}. Setelah pindah, kelompok itu belum punya koordinator.` : null,
    plan.plan.warnings.length ? `${plan.plan.warnings.join(" ")} Tetap boleh disimpan.` : null,
  ].filter(Boolean).join(" ") : "";

  return <>
    <Sheet open={open && who !== null} onClose={onClose} locked={busy} title={step === "tukar" ? "Tukar dengan" : `${verb} ${who?.name ?? ""}`}
      footer={step === "tujuan" ? <>
        <Button block disabled={!plain?.ok} onClick={next}>Lanjut</Button>
        <Button block variant="text" onClick={onClose}>Batal</Button>
      </> : <>
        <Button block disabled={!partner} onClick={() => setConfirming(true)}>Lanjut</Button>
        <Button block variant="text" onClick={() => { setPartner(null); setConfirming(true); }}>Pindahkan tanpa tukar</Button>
      </>}>
      <div className={css.sheetBody}>
        {banner}
        {who && <div className={css.sheetCard}>
          <Avatar name={who.name} />
          <span className={css.memberText}>
            <span className={css.memberName}>{who.name}</span>
            <span className={css.memberSub}>{who.department}{current ? `${who.department ? " · " : ""}sekarang di ${current.name}` : `${who.department ? " · " : ""}belum punya kelompok`}</span>
          </span>
        </div>}

        {step === "tujuan" && <>
          <fieldset className={css.radios}>
            <legend>{current ? "Pindah ke" : "Masuk ke"}</legend>
            {groups.filter(item => item.id !== current?.id).map(item => {
              const after = item.members.length + 1;
              return <label key={item.id} className={css.radio}>
                <input className={css.radioInput} type="radio" name={name} value={item.id} checked={target === item.id} onChange={() => { setTarget(item.id); clear(); }} />
                <GroupNo number={item.number} />
                <span className={css.radioText}>
                  <span className={css.radioTitle}>{item.name}</span>
                  <span className={css.radioSub}>{`Sekarang ${item.members.length} orang`}</span>
                </span>
                <Pill tone={sizeTone(after)}>{`jadi ${after}`}</Pill>
                <span className={css.radioMark} aria-hidden />
              </label>;
            })}
          </fieldset>
          {plain && !plain.ok && <ErrorLine>{plain.error}</ErrorLine>}
          {note && <p className={css.note} role="status">{note}</p>}
        </>}

        {step === "tukar" && goal && current && <>
          <div className={css.sheetCard}>
            <span className={css.memberText}>
              <span className={css.memberName}>{moveLine(groups, plain?.ok ? plain.plan.moves : [], id => person(id).name)}</span>
            </span>
            <Pill tone="warning">{`${goal.name} jadi ${goal.members.length + 1}`}</Pill>
          </div>
          {plain?.ok && <Banner tone="warning" title={`${plain.plan.warnings.join(" ")}`}>Tukar dengan satu anggota supaya ukuran tetap.</Banner>}
          <fieldset className={css.radios}>
            <legend>Tukar dengan</legend>
            {goal.members.map(member => {
              const item = person(member.employeeId);
              return <label key={member.employeeId} className={css.radio}>
                <input className={css.radioInput} type="radio" name={`${name}-t`} value={member.employeeId} checked={partner === member.employeeId} onChange={() => { setPartner(member.employeeId); clear(); }} />
                <Avatar name={item.name} />
                <span className={css.radioText}><span className={css.radioTitle}>{item.name}</span><span className={css.radioSub}>{item.department}</span></span>
                <span className={css.radioMark} aria-hidden />
              </label>;
            })}
          </fieldset>
          {partner && plan?.ok
            ? <p className={css.note} role="status">{plan.plan.sizes.map(item => `${item.group.name} ${item.after === item.before ? "tetap" : "jadi"} ${item.after} orang.`).join(" ")}</p>
            : <p className={css.note}>Belum ada yang dipilih. Pilih satu anggota, atau pindahkan tanpa tukar.</p>}
          <Button variant="text" size="m" onClick={() => { setStep("tujuan"); setPartner(null); }}>Pilih kelompok lain</Button>
        </>}
      </div>
    </Sheet>
    <ConfirmDialog open={open && confirming} onCancel={() => { if (!busy) setConfirming(false); }} onConfirm={save} busy={busy} busyLabel="Memindahkan"
      title={`${verb} ${who?.name ?? ""}?`} body={question} confirmLabel={verb} />
  </>;
}

/* ── Belum punya kelompok ─────────────────────────────────────────────────────────────────────── */

export function UngroupedSheet({ open, people, onClose, onPick }: { open: boolean; people: GroupPerson[]; onClose: () => void; onPick: (personId: string) => void }) {
  return <Sheet open={open} onClose={onClose} title="Belum punya kelompok" subtitle={people.length ? `${people.length} peserta belum masuk kelompok.` : undefined}>
    <div className={css.sheetBody}>
      {people.length === 0
        ? <p className={css.help}>Semua peserta sudah masuk kelompok.</p>
        : <List inset={16}>
          {people.map(item => <div key={item.id} className={css.memberRow}>
            <Avatar name={item.name} />
            <span className={css.memberText}>
              <span className={css.memberName}>{item.name}</span>
              <span className={css.memberSub}>{item.department}</span>
            </span>
            <Button variant="secondary" size="m" aria-label={`Pilih kelompok untuk ${item.name}`} onClick={() => onPick(item.id)}>Pilih kelompok</Button>
          </div>)}
        </List>}
    </div>
  </Sheet>;
}

