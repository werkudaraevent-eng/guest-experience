import { CheckCircle2, ExternalLink, Hourglass, MailOpen, XCircle } from "lucide-react";
import { Notice } from "@/components/ui";
import { Card, ConsoleButtonLink, PageHeader, Pill, StatCard, StatRow, type Crumb } from "@/components/console";
import { peopleByAnswer, type InviteOverview, type InviteOverviewSession, type InvitePerson } from "@/lib/pra-wam/invitation-admin";
import { sessionStatusLabels, sessionWhen } from "@/lib/pra-wam/sessions";
import { praWamPath } from "@/lib/routes";
import css from "./invitations-admin.module.css";

function Names({ label, people, empty }: { label: string; people: readonly InvitePerson[]; empty: string }) {
  return <details className={css.group} open={people.length > 0 && people.length <= 12}>
    <summary>{label} <b>{people.length}</b></summary>
    {people.length ? <ul className={css.names}>{people.map(person => <li key={person.id}><span>{person.name}</span>{person.department && <small>{person.department}</small>}</li>)}</ul> : <p className={css.empty}>{empty}</p>}
  </details>;
}

function SessionCard({ session }: { session: InviteOverviewSession }) {
  const answers = peopleByAnswer(session.people);
  const when = sessionWhen({ startsAt: session.startsAt, endsAt: session.endsAt, planFrom: null, planTo: null });
  return <Card title={<span className={css.title}>{session.title}{session.status !== "terbit" && <Pill tone="warn">{sessionStatusLabels[session.status]}</Pill>}</span>} headingLevel={3} id={`undangan-${session.id}`}>
    <p className={css.when}>{when}{session.place ? ` · ${session.place}` : ""}</p>
    {session.status !== "terbit" && <p className={css.empty}>Sesi ini belum terbit, jadi belum ada yang melihat undangannya.</p>}
    <p className={css.counts}>
      <Pill tone="ok">Hadir {session.counts.hadir}</Pill>
      <Pill tone="bad">Berhalangan {session.counts.izin}</Pill>
      <Pill tone="neutral">Belum menjawab {session.counts.belum}</Pill>
      <span className={css.of}>dari {session.counts.total} orang</span>
    </p>
    <Names label="Belum menjawab" people={answers.belum} empty="Semua sudah menjawab." />
    <Names label="Hadir" people={answers.hadir} empty="Belum ada yang menjawab hadir." />
    <Names label="Berhalangan" people={answers.izin} empty="Tidak ada yang berhalangan." />
  </Card>;
}

/**
 * Admin WAM → Undangan (14 Des 2026): the sessions sent as an ITAMxBOD invitation and who answered
 * Hadir or Berhalangan in each. Read only; the sessions are made in the app (Kelola → Sesi, "Kirim
 * sebagai undangan").
 */
export function PraWamInvitations({ overview, migration, crumbs = [], title = "Undangan" }: { overview: InviteOverview; migration: string; crumbs?: readonly Crumb[]; title?: string }) {
  const { sessions, totals, migrated } = overview;
  return <div className="stack">
    <PageHeader crumbs={crumbs} title={title}
      subtitle="Jawaban Hadir dan Berhalangan di undangan ITAMxBOD, per sesi. Sesi undangan dibuat dan diubah di aplikasi WAM."
      actions={<ConsoleButtonLink href={praWamPath.sessions} target="_blank" rel="noopener" icon={<ExternalLink size={18} aria-hidden />}>Kelola sesi<span className="sr-only"> (tab baru)</span></ConsoleButtonLink>} />
    {!migrated && <Notice tone="warning">Undangan menunggu migrasi {migration}. Sampai saat itu belum ada sesi undangan.</Notice>}
    {migrated && !sessions.length && <Notice tone="info">Belum ada sesi undangan. Buka Kelola sesi, pilih sebuah sesi, lalu centang Kirim sebagai undangan.</Notice>}
    {sessions.length > 0 && <StatRow label="Jawaban undangan dari semua sesi yang terbit">
      <StatCard label="Diundang" value={totals.total} note="orang di sesi terbit" icon={<MailOpen size={18} />} />
      <StatCard label="Hadir" value={totals.hadir} tone="ok" icon={<CheckCircle2 size={18} />} />
      <StatCard label="Berhalangan" value={totals.izin} tone="bad" icon={<XCircle size={18} />} />
      <StatCard label="Belum menjawab" value={totals.belum} tone="warn" icon={<Hourglass size={18} />} />
    </StatRow>}
    {sessions.map(session => <SessionCard key={session.id} session={session} />)}
  </div>;
}
