"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, GroupBadge, Pill, useToast } from "@/components/main-wam/ui";
import type { VoteForMe, VoteStatus, VoteView } from "@/lib/main-wam/vote";
import { mainWamApi } from "@/lib/routes";
import { failText, MwRequestError, mwRequest } from "../../peserta/request";
import { clockText, useRemaining } from "./useRemaining";
import css from "../game.module.css";

const PILL: Record<VoteStatus, { tone: "success" | "warning" | "neutral"; text: string }> = {
  dibuka: { tone: "success", text: "Dibuka" },
  menunggu: { tone: "warning", text: "Menunggu" },
  selesai: { tone: "neutral", text: "Selesai" },
};

/** An open screen asks again this often, so "Buka" and "Tutup" of the panitia reach it without a reload; in turns sooner, the next option waits. */
const VOTE_POLL_MS = 15_000;
const TURNS_POLL_MS = 5_000;

/** What I filled in, by option and criterion; a vote without criteria has one mark, under this key. */
const SINGLE = "nilai";
type Marks = Record<string, Record<string, number>>;

/** What this screen is about: the vote, and in turns the option open now. A new one starts a new form. */
const subjectOf = (vote: VoteView | null) => (vote ? `${vote.id}:${vote.active?.id ?? ""}` : "");
const savedMarks = (vote: VoteView | null): Marks =>
  (!vote?.mine ? {} : vote.criteria.length ? vote.marks : Object.fromEntries(Object.entries(vote.mine).map(([id, score]) => [id, { [SINGLE]: score }])));
const isSent = (vote: VoteView | null) => !!vote?.mine && (!vote.turns || vote.active?.id !== undefined && vote.mine[vote.active.id] !== undefined);

/**
 * Vote (FigCraft halaman 21b): nilai 1 sampai 5 kotak angka, satu nilai atau per kriteria, satu penilaian per orang per
 * sesi (bisa diubah selama dibuka). Semua pilihan sekaligus, atau bergiliran: hanya pilihan yang sedang dibuka panitia.
 * Kelompok sendiri tidak ikut dinilai. Mode demo tanpa sesi tersimpan: data contoh, tidak disimpan.
 */
export function VoteScreen({ isBod = false, initial }: { isBod?: boolean; initial: VoteForMe }) {
  const [view, setView] = useState(initial);
  const vote = view.vote;
  const [marks, setMarks] = useState<Marks>(() => savedMarks(vote));
  const [sent, setSent] = useState(() => isSent(vote));
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const left = useRemaining(vote?.status === "dibuka" ? vote.closesAt : null);

  const start = (data: VoteForMe) => { setMarks(savedMarks(data.vote)); setSent(isSent(data.vote)); };

  // The panitia opened, closed or changed the vote. Marks not sent yet stay while it is about the same thing.
  const follows = view.migrated && !view.demo;
  const subject = subjectOf(vote);
  const pollMs = vote?.turns ? TURNS_POLL_MS : VOTE_POLL_MS;
  useEffect(() => {
    if (!follows) return;
    let live = true;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<VoteForMe>(mainWamApi.generalVote).then(({ data }) => {
        if (!live) return;
        setView(data);
        if (subjectOf(data.vote) !== subject) start(data);
      }).catch(() => undefined);
    };
    const timer = window.setInterval(check, pollMs);
    document.addEventListener("visibilitychange", check);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [follows, subject, pollMs]);

  async function reread() {
    try {
      const { data } = await mwRequest<VoteForMe>(mainWamApi.generalVote);
      setView(data);
      start(data);
    } catch { /* The toast already says what happened; the screen stays. */ }
  }

  async function send() {
    if (!vote || saving) return;
    if (view.demo) { setSent(true); toast.show({ text: "Vote berhasil dikirim", tone: "success" }); return; }
    setSaving(true);
    try {
      const { data } = await mwRequest<VoteForMe>(mainWamApi.generalVote, {
        method: "POST",
        json: {
          sessionId: vote.id,
          scores: vote.options.map(({ id }) => ({
            optionId: id,
            ...(vote.criteria.length ? { marks: Object.fromEntries(vote.criteria.map(item => [item.id, marks[id]?.[item.id]])) } : { score: marks[id]?.[SINGLE] }),
          })),
        },
      });
      setView(data);
      start(data);
      toast.show({ text: "Vote berhasil dikirim", tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      if (error instanceof MwRequestError && (error.status === 409 || error.status === 404)) await reread();
    } finally { setSaving(false); }
  }

  if (!vote) {
    return (
      <ScreenContent>
        <div className={css.stack}>
          <section className={css.card}>
            <span className={css.kicker}>VOTE</span>
            <h2 className={css.heading}>Belum ada vote</h2>
            <p className={css.body}>Vote dibuka panitia saat acaranya tiba.</p>
          </section>
        </div>
      </ScreenContent>
    );
  }

  const open = vote.status === "dibuka";
  const rows = vote.criteria.length ? vote.criteria : [{ id: SINGLE, label: "", weight: 100 }];
  const filled = vote.options.filter(opt => rows.every(row => marks[opt.id]?.[row.id] !== undefined)).length;
  const allFilled = vote.options.length > 0 && filled === vote.options.length;
  // The panitia added an option or a criterion after I sent mine: the form comes back with what I gave, to complete it.
  const saved = savedMarks(vote);
  const complete = view.demo || vote.options.every(opt => rows.every(row => saved[opt.id]?.[row.id] !== undefined));
  const done = sent && complete;
  const pill = PILL[vote.status];
  const current = vote.turns ? vote.active : null;
  const scale = "Nilai 1 paling rendah, 5 paling tinggi.";
  const say = open && !vote.refusal && sent && !complete ? "Ada yang baru untuk dinilai. Lengkapi, lalu kirim lagi."
    : !open ? "Vote dibuka panitia saat sesinya mulai." : vote.refusal ? vote.refusal
    : vote.turns ? "Dinilai satu per satu. Layar ini berganti sendiri saat giliran berikutnya dibuka."
      : vote.ownLeftOut ? `Kelompokmu tidak ikut dinilai. ${scale}` : scale;

  const form = (
    <div className={css.stack}>
      {vote.options.map(opt => (
        <section key={opt.id} className={css.card}>
          <div className={css.optionHead}>
            {opt.group !== null && <GroupBadge number={opt.group} />}
            <h3 className={css.heading}>{opt.label}</h3>
          </div>
          {rows.map(row => (
            <div key={row.id} className={css.criterion}>
              {row.label && <p className={css.criterionName}>{row.label} <span className={css.criterionShare}>{row.weight}%</span></p>}
              <div className={css.scale5} role="group" aria-label={row.label ? `${row.label}, nilai untuk ${opt.label}` : `Nilai untuk ${opt.label}`}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    className={`${css.scaleBtn} ${marks[opt.id]?.[row.id] === n ? css.scaleBtnActive : ""}`}
                    aria-pressed={marks[opt.id]?.[row.id] === n}
                    onClick={() => setMarks(prev => ({ ...prev, [opt.id]: { ...prev[opt.id], [row.id]: n } }))}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
  const filling = open && !vote.refusal && !done && !current?.own && !(vote.turns && !current) && vote.options.length > 0;

  return <>
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <span className={css.kicker}>VOTE</span>
            <Pill tone={pill.tone}>{pill.text}</Pill>
          </div>
          <h2 className={css.heading}>{vote.title}</h2>
          {vote.description && <p className={css.body}>{vote.description}</p>}
          {vote.coeJuror && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Juri COE{vote.bodWeight === null ? "" : ` · bobot ${100 - vote.bodWeight}%`}</Pill>}
          {isBod && !vote.refusal && <Pill tone="gold"><ShieldCheck size={14} aria-hidden /> Juri BOD{vote.bodWeight ? ` · bobot ${vote.bodWeight}%` : ""}</Pill>}
          <p className={css.body}>{say}</p>
          {left !== null && <p className={css.body}>Sisa waktu <b className={css.clock}>{clockText(left)}</b></p>}
          {view.demo && <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>}
        </section>

        {!open || vote.refusal ? null : vote.turns && !current ? (
          <section className={css.card}>
            <h2 className={css.heading}>Menunggu giliran berikutnya</h2>
            <p className={css.body}>Penilaian dibuka panitia sesudah penampilan selesai.</p>
          </section>
        ) : current?.own ? (
          <section className={css.card}>
            <div className={css.optionHead}>
              {current.group !== null && <GroupBadge number={current.group} />}
              <h2 className={css.heading}>Kelompokmu sedang dinilai</h2>
            </div>
            <p className={css.body}>Kelompokmu tidak menilai dirinya sendiri.</p>
          </section>
        ) : done ? (
          <section className={`${css.card} ${css.cardSuccess}`}>
            <h2 className={css.heading}>Penilaian terkirim</h2>
            <p className={css.body}>{current ? `Nilaimu untuk ${current.label} sudah tersimpan.` : `Terima kasih sudah berpartisipasi pada ${vote.title}.`}</p>
            <Button variant="secondary" block onClick={() => setSent(false)}>Ubah nilai</Button>
          </section>
        ) : form}
      </div>
    </ScreenContent>
    {filling && (
      <ActionBar className={vote.options.length > 1 ? css.barTall : css.bar} note={vote.options.length > 1 ? `${filled} dari ${vote.options.length} dinilai` : undefined}>
        <Button block disabled={!allFilled} loading={saving} loadingLabel="Mengirim" onClick={send}>Kirim penilaian</Button>
      </ActionBar>
    )}
  </>;
}
