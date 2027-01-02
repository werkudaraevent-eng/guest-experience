"use client";

import { useEffect, useState } from "react";
import { Download, Vote } from "lucide-react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, ConfirmDialog, GroupBadge, List, ListRow, Pill, SectionHeader, useToast } from "@/components/main-wam/ui";
import { labSent, type LabControl, type LabPhase, type LabSwitch } from "@/lib/main-wam/ai-lab";
import { LAB_CLOSE_ASK, labStatus } from "@/lib/main-wam/lapangan";
import { dayClock } from "@/lib/main-wam/panitia/format";
import { fileSizeLabel } from "@/lib/main-wam/wrapped";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useServerState } from "../api";
import css from "./ai-lab-control.module.css";

const POLL_MS = 15_000;
const PHASES: Record<LabPhase, { tone: "success" | "neutral" | "warning"; text: string }> = {
  buka: { tone: "success", text: "Dibuka" }, belum: { tone: "warning", text: "Belum dibuka" }, tutup: { tone: "neutral", text: "Ditutup" },
};
const voteLine = ({ status, voters }: NonNullable<LabControl["vote"]>) =>
  status === "menunggu" ? "Belum dibuka. Buka saat kelompok mulai presentasi." : `${status === "dibuka" ? "Sedang dibuka" : "Selesai"}, ${voters} juri sudah menilai`;

/**
 * Kendali AI Lab (owner, 2 Jan 2027: its own menu for the panitia and the interns, as every game has): open and close the
 * uploads, each kelompok's files to download, and the way to the jury's vote. The hours are set in Admin.
 */
export function AiLabControlScreen({ initial, live: follows = true }: { initial: LabControl; /** Off in the dev preview. */ live?: boolean }) {
  const [view, setView] = useServerState(initial);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [stale, setStale] = useState(false);
  const toast = useToast();
  const { board, hidden, vote } = view;
  const now = new Date(view.now);

  useEffect(() => {
    if (!follows || busy) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<LabControl>(mainWamApi.labControl).then(({ data }) => { if (live) { setView(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [follows, busy, setView]);

  async function change(wanted: LabSwitch) {
    setAsking(false);
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await mwRequest<LabControl>(mainWamApi.labControl, { method: "POST", json: { now: wanted } });
      setView(data);
      setStale(false);
      toast.show({ text: wanted === "buka" ? "Unggahan AI Lab dibuka" : "Unggahan AI Lab ditutup", tone: "success" });
    } catch (error) { toast.show({ text: failText(error), tone: "error" }); }
    finally { setBusy(false); }
  }

  const open = board.phase === "buka";
  return <>
    <ScreenContent>
      {stale && <Banner tone="offline" title="Sambungan terputus">Isi layar ini mungkin belum yang terbaru.</Banner>}
      {hidden && <Banner tone="warning" title="Masih dirahasiakan dari peserta">Peserta baru melihat AI Lab dan bisa mengunggah sesudah spill dibuka di Admin. Jangan diceritakan dulu.</Banner>}
      {!board.storage && <Banner tone="error" title="Penyimpanan file belum siap">Peserta belum bisa mengunggah. Hubungi tim CoE.</Banner>}

      <Card as="section" aria-labelledby="mw-lab-unggahan" className={css.card}>
        <div className={css.head}>
          <h2 id="mw-lab-unggahan" className={css.title}>Unggahan kelompok</h2>
          <Pill tone={PHASES[board.phase].tone} dot={open}>{PHASES[board.phase].text}</Pill>
        </div>
        <p className={css.text}>{labStatus(board, now)}</p>
        {open ? <Button block variant="secondary" disabled={busy} onClick={() => setAsking(true)}>Tutup unggahan</Button>
          : <Button block disabled={busy} onClick={() => void change("buka")}>{board.phase === "tutup" ? "Buka lagi" : "Buka sekarang"}</Button>}
      </Card>

      <section className={css.section} aria-labelledby="mw-lab-vote">
        <SectionHeader title={<span id="mw-lab-vote">Vote juri</span>} />
        {vote ? <List><ListRow icon={<Vote />} title={vote.title} sub={voteLine(vote)} href={mainWamPath.voteControl(vote.id)} /></List>
          : <p className={css.note}>Vote juri AI Lab belum ada atau belum dapat dibaca. Cek di menu Vote.</p>}
      </section>

      <section className={css.section} aria-labelledby="mw-lab-file">
        <SectionHeader title={<span id="mw-lab-file">File kelompok</span>} sub={`${labSent(board)} dari ${board.groups.length} kelompok sudah mengunggah`} />
        {board.groups.map(group => <Card key={group.id} as="article" flush aria-label={group.name}>
          <div className={css.group}>
            <GroupBadge number={group.number} size="s" />
            <h3 className={css.name}>{group.name}</h3>
            <span className={css.count}>{group.files.length ? `${group.files.length} file` : "Belum ada file"}</span>
          </div>
          {group.files.length > 0 && <ul className={css.files}>{group.files.map(file => <li key={file.id}>
            <a className={css.file} href={mainWamApi.labControlFile(group.id, file.id)} aria-label={`Unduh ${file.name}`}>
              <span className={css.words}><span className={css.fileName}>{file.name}</span><span className={css.meta}>{`${fileSizeLabel(file.size)} · ${file.by} · ${dayClock(file.at, now)}`}</span></span>
              <Download aria-hidden />
            </a>
          </li>)}</ul>}
        </Card>)}
        {!board.groups.length && <p className={css.note}>Belum ada kelompok.</p>}
      </section>
    </ScreenContent>
    <ConfirmDialog open={asking} title={LAB_CLOSE_ASK.title} body={LAB_CLOSE_ASK.body} confirmLabel={LAB_CLOSE_ASK.confirmLabel} onCancel={() => setAsking(false)} onConfirm={() => void change("tutup")} />
  </>;
}
