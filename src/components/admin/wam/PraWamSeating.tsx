"use client";

import { useId, useState } from "react";
import { Armchair, Trash2, Wand2 } from "lucide-react";
import { Notice } from "@/components/ui";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { Card, ConsoleButton, PageHeader, Pill, SegmentedControl, type Crumb } from "@/components/console";
import { SeatMap } from "@/components/pra-wam/invitation/SeatMap";
import { SEAT_CAPACITY, SEAT_ROLES, seatPlace, seatRoleLabels, seatRoleNote, seatSpots, type SeatCandidate, type SeatOccupant, type SeatPlan, type SeatRole } from "@/lib/pra-wam/invitation-seating";
import { sessionWhen } from "@/lib/pra-wam/sessions";
import { wamAdminSeatsApi } from "@/lib/routes";
import css from "./seating-admin.module.css";

/*
 * Admin WAM → Denah duduk (15 Des 2026): the panitia seats everyone in each ITAMxBOD session, nobody picks their
 * own chair. One room, so one plan: the same SeatMap the participants see, here every chair is clickable and a panel
 * sets who sits in it and as what, named by position (Peserta, HOD, Sekretaris, BOD, EO). "Bagi otomatis" fills the empty chairs
 * (BOD first, then EO, then by name) to start from; a person has one chair, so seating them again moves them.
 */

export type SeatSessionTab = {
  id: string; title: string; startsAt: string | null; endsAt: string | null; place: string; status: "draf" | "terbit" | "batal";
  people: number; seated: number; href: string;
};
/** The three calls the page makes; the dev preview swaps in made-up ones (there is no server there). */
export type SeatApi = {
  save: (sessionId: string, seatNo: number, employeeId: string | null, role: SeatRole) => Promise<SeatPlan>;
  auto: (sessionId: string) => Promise<SeatPlan>;
  clear: (sessionId: string) => Promise<SeatPlan>;
};
const call = async (init: { method: "PUT" | "POST"; body: unknown }): Promise<SeatPlan> => (await adminRequest<SeatPlan>(wamAdminSeatsApi, { method: init.method, body: JSON.stringify(init.body) })).data as SeatPlan;
const realApi: SeatApi = {
  save: (sessionId, seatNo, employeeId, role) => call({ method: "PUT", body: { sessionId, seatNo, employeeId, role } }),
  auto: sessionId => call({ method: "POST", body: { sessionId, action: "auto" } }),
  clear: sessionId => call({ method: "POST", body: { sessionId, action: "clear" } }),
};

type Message = { tone: "ok" | "bad"; text: string } | null;

export function PraWamSeating({ inviteMigrated, inviteMigration, seatMigration, sessions, initial, crumbs = [], title = "Denah duduk", api = realApi }: {
  inviteMigrated: boolean; inviteMigration: string; seatMigration: string; sessions: readonly SeatSessionTab[]; initial: SeatPlan | null; crumbs?: readonly Crumb[]; title?: string; api?: SeatApi;
}) {
  const id = useId();
  const [plan, setPlan] = useState(initial);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const current = plan ? sessions.find(tab => tab.id === plan.session.id) : undefined;
  const candidates = plan?.candidates ?? [];
  const assignments = plan?.seats ?? [];
  const byId = new Map(candidates.map(item => [item.id, item]));
  const chairOf = new Map(assignments.map(item => [item.employeeId, item.seatNo]));
  const at = (seatNo: number) => assignments.find(item => item.seatNo === seatNo);
  // The room has enough chairs for everyone who may sit, and for the highest chair already set.
  const total = Math.min(SEAT_CAPACITY, Math.max(2, candidates.filter(item => !item.away).length, assignments.length ? Math.max(...assignments.map(item => item.seatNo)) + 1 : 0));
  const spots = seatSpots(total);
  const seats: (SeatOccupant | null)[] = Array.from({ length: total }, (_, seatNo) => {
    const row = at(seatNo);
    const person = row ? byId.get(row.employeeId) : undefined;
    return row && person ? { name: person.name, department: person.department, role: row.role, mbti: null, starters: [] } : null;
  });
  const unseated = candidates.filter(item => !item.away && !chairOf.has(item.id));
  const pickedRow = picked !== null ? at(picked) : undefined;
  const pickedPerson = pickedRow ? byId.get(pickedRow.employeeId) : undefined;
  const tooMany = candidates.filter(item => !item.away).length > SEAT_CAPACITY;

  async function run(job: () => Promise<SeatPlan>, success: string) {
    setBusy(true); setMessage(null); setConfirmClear(false);
    try { setPlan(await job()); setMessage({ tone: "ok", text: success }); }
    catch (problem) { setMessage({ tone: "bad", text: errorMessage(problem) }); }
    setBusy(false);
  }
  const sessionId = plan?.session.id ?? "";
  /** Puts someone in the picked chair (null empties it). Their old chair is freed by the server; they keep the role they had. */
  const seatPerson = (employeeId: string | null) => {
    if (picked === null || !plan) return;
    const person = employeeId ? byId.get(employeeId) : undefined;
    const keep = employeeId ? assignments.find(item => item.employeeId === employeeId)?.role : undefined;
    const role: SeatRole = keep ?? person?.suggested ?? "peserta";
    void run(() => api.save(plan.session.id, picked, employeeId, role), employeeId ? `${person?.name ?? "Orang itu"} duduk di kursi ${picked + 1}.` : `Kursi ${picked + 1} dikosongkan.`);
  };
  const setRole = (role: SeatRole) => {
    if (picked === null || !pickedRow || !plan) return;
    void run(() => api.save(plan.session.id, picked, pickedRow.employeeId, role), `${pickedPerson?.name ?? "Orang itu"} jadi ${seatRoleLabels[role]}.`);
  };

  return <div className="stack">
    <PageHeader crumbs={crumbs} title={title}
      subtitle="Atur siapa duduk di kursi mana di tiap sesi ITAMxBOD, termasuk HOD dan Sekretaris. Peserta tidak memilih sendiri; mereka melihat denahnya setelah menekan Konfirmasi Hadir." />
    {!inviteMigrated && <Notice tone="warning">Undangan menunggu migrasi {inviteMigration}. Sampai saat itu belum ada sesi undangan.</Notice>}
    {inviteMigrated && !sessions.length && <Notice tone="info">Belum ada sesi undangan. Buat dulu di aplikasi WAM (Kelola → Sesi, centang Kirim sebagai undangan).</Notice>}

    {sessions.length > 0 && <nav aria-label="Sesi undangan">
      <ul className={css.tabs}>
        {sessions.map(tab => <li key={tab.id}><a className={css.tab} href={tab.href} aria-current={tab.id === plan?.session.id ? "page" : undefined}>
          <span className={css.tabTitle}>{tab.title}</span>
          <span className={css.tabMeta}>{tab.seated} dari {tab.people} sudah dapat kursi{tab.status !== "terbit" ? " · belum terbit" : ""}</span>
        </a></li>)}
      </ul>
    </nav>}

    {plan && !plan.migrated && <Notice tone="warning">Denah duduk menunggu migrasi {seatMigration}. Sampai saat itu kursi belum bisa diatur.</Notice>}
    {plan && tooMany && <Notice tone="warning">Ada lebih dari {SEAT_CAPACITY} orang di sesi ini, sedangkan ruangan hanya muat {SEAT_CAPACITY} kursi. Sisanya tidak mendapat kursi.</Notice>}

    {plan && <Card title={plan.session.title} headingLevel={2} id={`${id}-denah`}>
      <p className={css.when}>{sessionWhen({ startsAt: plan.session.startsAt, endsAt: plan.session.endsAt, planFrom: null, planTo: null })}{plan.session.place ? ` · ${plan.session.place}` : ""}</p>
      {current && current.status !== "terbit" && <p className={css.empty}>Sesi ini belum terbit, jadi peserta belum melihat undangan maupun denahnya.</p>}
      <div className="stack">
        <div className={css.actions}>
          <ConsoleButton variant="primary" icon={<Wand2 size={18} aria-hidden />} disabled={busy || !plan.migrated || !unseated.length} onClick={() => void run(() => api.auto(sessionId), "Kursi dibagi otomatis. Periksa dan ubah bila perlu.")}>Bagi otomatis</ConsoleButton>
          {!confirmClear
            ? <ConsoleButton icon={<Trash2 size={18} aria-hidden />} disabled={busy || !assignments.length} onClick={() => setConfirmClear(true)}>Kosongkan semua</ConsoleButton>
            : <>
              <ConsoleButton variant="primary" disabled={busy} onClick={() => void run(() => api.clear(sessionId), "Semua kursi dikosongkan.")}>Ya, kosongkan {assignments.length} kursi</ConsoleButton>
              <ConsoleButton disabled={busy} onClick={() => setConfirmClear(false)}>Batal</ConsoleButton>
            </>}
          <Pill tone={assignments.length === 0 ? "neutral" : unseated.length ? "warn" : "ok"}>{assignments.length} dari {candidates.filter(item => !item.away).length} sudah dapat kursi</Pill>
        </div>
        <p className={`${css.status} ${message?.tone === "bad" ? css.statusBad : message?.tone === "ok" ? css.statusOk : ""}`} role="status" aria-live="polite">{message?.text ?? ""}</p>

        <div className={css.editor}>
          <div className={css.mapBox}>
            <SeatMap total={total} mine={null} room={plan.session.place || "pertemuan"} seats={seats} picked={picked} onPick={setPicked} />
          </div>

          <div className={css.panel}>
            {picked === null ? <p className={css.empty}>Ketuk sebuah kursi di denah untuk mengatur siapa yang duduk di sana.</p> : <>
              <div className={css.panelHead}>
                <h3 className={css.panelTitle}>Kursi {picked + 1}</h3>
                <p className={css.panelPlace}>{seatPlace(spots[picked])}</p>
              </div>
              <div className="field">
                <label htmlFor={`${id}-orang`}>Siapa yang duduk di sini</label>
                <select id={`${id}-orang`} className="select" value={pickedRow?.employeeId ?? ""} disabled={busy || !plan.migrated} onChange={event => seatPerson(event.target.value || null)}>
                  <option value="">Kosong</option>
                  {unseated.length > 0 && <optgroup label="Belum dapat kursi">{unseated.map(item => <option key={item.id} value={item.id}>{item.name}{item.department ? ` · ${item.department}` : ""}</option>)}</optgroup>}
                  <optgroup label="Sudah dapat kursi (dipindah ke sini)">
                    {candidates.filter(item => chairOf.has(item.id) && chairOf.get(item.id) !== picked).map((item: SeatCandidate) => <option key={item.id} value={item.id}>{item.name} · kursi {chairOf.get(item.id)! + 1}</option>)}
                  </optgroup>
                  {pickedPerson && <optgroup label="Duduk di kursi ini"><option value={pickedPerson.id}>{pickedPerson.name}{pickedPerson.away ? " (tidak di sesi lagi)" : ""}</option></optgroup>}
                </select>
              </div>
              <div className={css.roles}>
                <span id={`${id}-peran`}>Peran di meja</span>
                {pickedRow
                  ? <SegmentedControl label="Peran di meja" value={pickedRow.role} onChange={role => { if (!busy) setRole(role); }} options={SEAT_ROLES.map(role => ({ value: role, label: seatRoleLabels[role] }))} />
                  : <p className={css.empty}>Pilih orangnya dulu, baru perannya.</p>}
                {pickedRow && <p className={css.panelPlace}>{seatRoleNote[pickedRow.role]}{pickedPerson?.department ? ` · ${pickedPerson.department}` : ""}</p>}
              </div>
              {pickedRow && <div className={css.actions}><ConsoleButton icon={<Armchair size={18} aria-hidden />} disabled={busy} onClick={() => seatPerson(null)}>Kosongkan kursi ini</ConsoleButton></div>}
            </>}

            <ul className={css.legend} aria-label="Arti warna kursi">
              <li><span className={`${css.dot} ${css.dotBod}`} aria-hidden />BOD</li>
              <li><span className={`${css.dot} ${css.dotEo}`} aria-hidden />EO</li>
              <li><span className={`${css.dot} ${css.dotHod}`} aria-hidden />HOD</li>
              <li><span className={`${css.dot} ${css.dotSek}`} aria-hidden />Sekretaris (SEK)</li>
              <li><span className={`${css.dot} ${css.dotPeer}`} aria-hidden />Peserta</li>
              <li><span className={`${css.dot} ${css.dotEmpty}`} aria-hidden />Kosong</li>
            </ul>
            <details className={css.group} open={unseated.length > 0 && unseated.length <= 12}>
              <summary>Belum dapat kursi <b>{unseated.length}</b></summary>
              {unseated.length ? <ul className={css.names}>{unseated.map(item => <li key={item.id}><span>{item.name}</span>{item.department && <small>{item.department}</small>}</li>)}</ul> : <p className={css.empty}>Semua orang di sesi ini sudah dapat kursi.</p>}
            </details>
          </div>
        </div>
      </div>
    </Card>}
  </div>;
}
