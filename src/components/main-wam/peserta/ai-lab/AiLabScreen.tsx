"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, FileUp, Trash2 } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { useServerState } from "@/components/main-wam/panitia/api";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, ConfirmDialog, IconBox, IconButton, ProgressBar, SectionHeader, useToast } from "@/components/main-wam/ui";
import { putFile, putProblem } from "@/components/pra-wam/photoUpload";
import { LAB_ACCEPT, LAB_MAX_FILES, LAB_MAX_MB, labExt, LAB_TYPES, labStartSchema, type LabConfirm, type LabFile, type LabTicket, type LabView } from "@/lib/main-wam/ai-lab";
import { translateKnown } from "@/lib/main-wam/i18n";
import { dayTime } from "@/lib/main-wam/peserta/format";
import { fileSizeLabel } from "@/lib/main-wam/wrapped";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest, MwRequestError } from "../request";
import guide from "../pasar/pasar.module.css";
import css from "./ai-lab.module.css";

const POLL_MS = 45_000;
const JITTER_MS = 15_000;
const PREPARE = ["1", "2", "3", "4"] as const;

/** AI Lab (owner, 30 Dec 2026): what to prepare, and the files the kelompok hands in, such as its PPT, while Admin has uploads open. */
export function AiLabScreen({ initial, hidden = false, uploading: sample = null }: { initial: LabView; hidden?: boolean; /** Dev preview only. */ uploading?: { name: string; share: number } | null }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [view, setView] = useServerState(initial);
  const [stale, setStale] = useState(false);
  const [sending, setSending] = useState(sample);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<LabFile | null>(null);
  const [busy, setBusy] = useState(false);
  const { mine, hours, phase, storage } = view;
  const member = !!mine;

  // Another member's file and the opening hours, without leaving the screen.
  useEffect(() => {
    if (!member) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<LabView>(mainWamApi.aiLab).then(({ data }) => { if (live) { setView(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS + Math.random() * JITTER_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [member, setView]);

  const active = sending !== null;
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  async function send(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file || sending) return;
    const checked = labStartSchema.safeParse({ name: file.name, size: file.size });
    if (!checked.success) { setError(translateKnown(lang, checked.error.issues[0].message)); return; }
    const agreed = checked.data;
    setError("");
    setSending({ name: agreed.name, share: 0 });
    try {
      const { data: ticket } = await mwRequest<LabTicket>(mainWamApi.aiLab, { method: "POST", json: agreed });
      const problem = putProblem(await putFile(ticket.uploadUrl, file, LAB_TYPES[labExt(agreed.name)!].mime, share => setSending({ name: agreed.name, share: Math.min(share, 0.99) })));
      if (problem) throw new MwRequestError(translateKnown(lang, problem));
      const { data } = await mwRequest<LabView>(mainWamApi.aiLab, { method: "PUT", json: { ...agreed, key: ticket.key, token: ticket.token } satisfies LabConfirm });
      setView(data);
      toast.show({ text: t("lab.uploaded"), tone: "success" });
    } catch (problem) { setError(failText(problem)); }
    finally { setSending(null); }
  }

  async function remove(file: LabFile) {
    setBusy(true);
    setError("");
    try {
      const { data } = await mwRequest<LabView>(mainWamApi.aiLab, { method: "DELETE", json: { id: file.id } });
      setView(data);
      toast.show({ text: t("lab.removed"), tone: "success" });
    } catch (problem) { setError(failText(problem)); }
    finally { setBusy(false); setRemoving(null); }
  }

  const words = phase === "belum" ? t("lab.phase.belum", { time: dayTime(hours.open, lang) })
    : phase === "tutup" ? t("lab.phase.tutup")
      : hours.close ? t("lab.phase.buka", { time: dayTime(hours.close, lang) }) : t("lab.phase.bukaTerus");
  const open = phase === "buka" && storage;

  return <ScreenContent>
    {hidden && <Banner tone="info">{t("pasar.hidden")}</Banner>}
    <Card as="section" aria-labelledby="mw-lab-tugas" className={guide.goal}>
      <h2 id="mw-lab-tugas" className={guide.goalHead}>{t("lab.goal")}</h2>
      <p className={guide.goalText}>{t("lab.goalText")}</p>
    </Card>
    <section className={guide.section}>
      <SectionHeader title={t("lab.prepare")} />
      <Card><ul className={guide.points}>{PREPARE.map(n => <li key={n}>{t(`lab.prepare.${n}`)}</li>)}</ul></Card>
    </section>
    {mine && <section className={guide.section}>
      <SectionHeader title={t("lab.files", { team: mine.team })} sub={t("lab.shared")} />
      {stale && <Banner tone="offline">{t("lab.stale")}</Banner>}
      <Banner tone={phase === "buka" ? "success" : "info"}>{storage ? words : t("lab.noStorage")}</Banner>
      {mine.files.length > 0 ? <Card flush><ul className={css.files}>{mine.files.map(file => <li key={file.id} className={css.file}>
        <a className={css.open} href={mainWamApi.aiLabFile(file.id)} aria-label={t("lab.openFile", { name: file.name })}>
          <IconBox icon={<FileText />} />
          <span className={css.words}><span className={css.name}>{file.name}</span><span className={css.meta}>{`${fileSizeLabel(file.size)} · ${file.by} · ${dayTime(file.at, lang)}`}</span></span>
        </a>
        {open && <IconButton icon={<Trash2 />} label={t("lab.remove", { name: file.name })} disabled={active} onClick={() => setRemoving(file)} />}
      </li>)}</ul></Card> : <p className={guide.note}>{t("lab.none")}</p>}
      {error && <Banner tone="error">{error}</Banner>}
      {sending && <Card className={css.sending}>
        <ProgressBar value={Math.round(sending.share * 100)} label={t("lab.uploading", { name: sending.name })} valueText={`${Math.round(sending.share * 100)}%`} />
        <p className={guide.note}>{t("lab.stay")}</p>
      </Card>}
      {open && (mine.files.length >= LAB_MAX_FILES ? <p className={guide.note}>{t("lab.full", { max: LAB_MAX_FILES })}</p> : <>
        <input ref={input} type="file" accept={LAB_ACCEPT} hidden tabIndex={-1} aria-hidden data-testid="lab-file" onChange={event => void send(event.target.files?.[0])} />
        <Button block icon={<FileUp />} disabled={active} onClick={() => input.current?.click()}>{t(mine.files.length ? "lab.uploadMore" : "lab.upload")}</Button>
        <p className={guide.note}>{t("lab.help", { mb: LAB_MAX_MB, max: LAB_MAX_FILES })}</p>
      </>)}
    </section>}
    <ConfirmDialog open={!!removing} tone="danger" title={t("lab.removeTitle")} body={removing ? t("lab.removeBody", { name: removing.name }) : undefined} confirmLabel={t("lab.removeConfirm")}
      busy={busy} busyLabel={t("lab.removing")} onCancel={() => setRemoving(null)} onConfirm={() => { if (removing) void remove(removing); }} />
  </ScreenContent>;
}
