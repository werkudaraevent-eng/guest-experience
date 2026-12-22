"use client";

import { useState } from "react";
import { Bell, CircleCheck, Download, Hourglass, ListChecks, Lock, Megaphone, Timer } from "lucide-react";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Button, Card, CardHead, ConfirmDialog, EmptyState, List, ListRow, Pill, SectionHeader, TextLink, useToast } from "@/components/main-wam/ui";
import { dayClock } from "@/lib/main-wam/panitia/format";
import { resultLine, type ChoiceResult } from "@/lib/main-wam/pilihan";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { errorText, panitiaRequest, usePanitiaApi } from "../panitia/api";
import { CountBar } from "./ChoiceScreen";
import css from "./pilihan.module.css";

/*
 * Hasil pilihan (panitia, FigCraft batch9az): every choice sent with an announcement, its numbers per
 * option, who has not answered yet (Ingatkan), Tutup pilihan, and Unduh daftar (CSV for the kitchen,
 * the hotel or a vendor). Panitia screens stay Indonesian.
 */

/** "Dibuka · tutup Sel, 6 Jan · 18.00" or "Ditutup". */
function StatusPill({ result, now }: { result: ChoiceResult; now: Date }) {
  return result.closed
    ? <Pill tone="success" icon={<CircleCheck />}>Ditutup</Pill>
    : <Pill tone="primary" icon={<Timer />}>{`Dibuka · tutup ${dayClock(result.closesAt, now)}`}</Pill>;
}

/** The actions of one choice: Ingatkan (who has not answered), Unduh daftar, Tutup pilihan (asks first). */
function useChoiceActions(onChange: (next: ChoiceResult) => void) {
  const toast = useToast();
  const api = usePanitiaApi();
  const [busy, setBusy] = useState<string | null>(null);
  const [closing, setClosing] = useState<ChoiceResult | null>(null);

  async function remind(result: ChoiceResult) {
    if (busy) return;
    setBusy(`ingatkan-${result.id}`);
    try {
      const answer = await panitiaRequest<{ count: number }>(mainWamApi.choiceRemind(result.id), { method: "POST" });
      toast.show({ text: answer.count > 0 ? `Pengingat terkirim ke ${answer.count} orang` : "Semua sudah memilih", tone: "success" });
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
    } finally { setBusy(null); }
  }

  async function close() {
    if (!closing || busy) return;
    setBusy(`tutup-${closing.id}`);
    try {
      const answer = await panitiaRequest<{ result: ChoiceResult }>(mainWamApi.choiceManage(closing.id), { method: "PATCH", json: { action: "tutup" } });
      onChange(answer.result);
      setClosing(null);
      toast.show({ text: "Pilihan ditutup", tone: "success" });
      api.refresh();
    } catch (error) {
      setClosing(null);
      toast.show({ text: errorText(error), tone: "error" });
    } finally { setBusy(null); }
  }

  const buttons = (result: ChoiceResult) => {
    const waiting = result.reached - result.answered;
    return <>
      {!result.closed && waiting > 0 && <Button block variant="secondary" icon={<Bell />} loading={busy === `ingatkan-${result.id}`} loadingLabel="Mengirim…" onClick={() => remind(result)}>{`Ingatkan ${waiting} orang`}</Button>}
      <Button block variant={result.closed ? "primary" : "secondary"} icon={<Download />} href={mainWamApi.choiceExport(result.id)} external>Unduh daftar</Button>
      {!result.closed && <Button block variant="text" icon={<Lock />} onClick={() => setClosing(result)} disabled={!!busy}>Tutup pilihan</Button>}
    </>;
  };

  const dialog = <ConfirmDialog open={closing !== null} onCancel={() => setClosing(null)} onConfirm={close} busy={!!busy && busy.startsWith("tutup-")} busyLabel="Menutup…"
    title="Tutup pilihan sekarang?" body={closing ? `Sesudah ditutup, peserta tidak bisa memilih atau mengubah. ${closing.reached - closing.answered} orang belum memilih.` : ""} confirmLabel="Tutup pilihan" />;

  return { buttons, dialog };
}

function Summary({ result }: { result: ChoiceResult }) {
  const line = resultLine(result);
  return <>
    {line && <p className={css.text}>{line}</p>}
    <div className={css.homeCount}>
      <p className={css.homeCountText}><b>{`${result.answered} dari ${result.reached} sudah memilih`}</b></p>
      <CountBar value={result.answered} max={result.reached} />
    </div>
  </>;
}

/** Hasil pilihan: one card per choice sent, the open ones first. */
export function ChoiceResultsScreen({ migrated, choices: initial, now: nowIso }: { migrated: boolean; choices: ChoiceResult[]; now: string }) {
  const now = new Date(nowIso);
  const [choices, setChoices] = useState(initial);
  const { buttons, dialog } = useChoiceActions(next => setChoices(current => current.map(item => item.id === next.id ? next : item)));
  if (!migrated) return <ScreenContent><Card as="article"><CardHead icon={<Hourglass />} title="Menunggu pembaruan sistem" sub="Hasil pilihan tampil setelah pembaruan sistem dijalankan." /></Card></ScreenContent>;
  if (!choices.length) return <ScreenContent>
    <EmptyState icon={<ListChecks />} title="Belum ada pilihan" action={<Button variant="tonal" size="m" icon={<Megaphone />} href={mainWamPath.announce}>Buat pengumuman</Button>}>
      Tambahkan pilihan di Pengumuman baru, misalnya menu makan atau kegiatan wellness.
    </EmptyState>
  </ScreenContent>;
  const ordered = [...choices].sort((a, b) => Number(a.closed) - Number(b.closed) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return <ScreenContent>
    {ordered.map(result => <Card key={result.id} as="article" aria-labelledby={`mw-hasil-${result.id}`}>
      <div className={css.home}>
        <div className={css.resultHead}>
          <h2 id={`mw-hasil-${result.id}`} className={css.resultTitle}>{result.title}</h2>
          <StatusPill result={result} now={now} />
        </div>
        <Summary result={result} />
        {buttons(result)}
        <TextLink chevron href={mainWamPath.choiceManage(result.id)}>Lihat siapa memilih apa</TextLink>
      </div>
    </Card>)}
    <p className={css.text}>Jumlah per pilihan hanya tampil untuk panitia. Unduh daftar untuk dapur, hotel, atau vendor.</p>
    {dialog}
  </ScreenContent>;
}

/** One choice's result: per option the people who picked it, and who has not answered yet. */
export function ChoiceResultScreen({ result: initial, now: nowIso }: { result: ChoiceResult; now: string }) {
  const now = new Date(nowIso);
  const [result, setResult] = useState(initial);
  const { buttons, dialog } = useChoiceActions(setResult);
  return <ScreenContent>
    <Card as="section" aria-labelledby="mw-hasil-judul">
      <div className={css.home}>
        <div className={css.resultHead}>
          <h2 id="mw-hasil-judul" className={css.resultTitle}>{result.title}</h2>
          <StatusPill result={result} now={now} />
        </div>
        <p className={css.text}>{[result.mode === "satu" ? "Pilih satu" : `Pilih paling banyak ${result.maxPicks}`, result.audience, result.by ? `dikirim ${result.by}` : ""].filter(Boolean).join(" · ")}</p>
        <Summary result={result} />
        {buttons(result)}
      </div>
    </Card>
    {result.options.map(option => <ScreenSection key={option.id} label={option.label}>
      <SectionHeader title={option.label} sub={option.stock === null ? `${option.taken} orang` : `${option.taken} dari ${option.stock} tempat${option.taken >= option.stock ? " · penuh" : ""}`} />
      {option.people.length
        ? <List>{option.people.map(person => <ListRow key={person.id} title={person.name} sub={person.department || undefined} />)}</List>
        : <p className={css.text}>Belum ada yang memilih ini.</p>}
    </ScreenSection>)}
    <ScreenSection label="Belum memilih">
      <SectionHeader title="Belum memilih" sub={`${result.waiting.length} orang`} />
      {result.waiting.length
        ? <List>{result.waiting.map(person => <ListRow key={person.id} title={person.name} sub={person.department || undefined} />)}</List>
        : <p className={css.text}>Semua sudah memilih.</p>}
    </ScreenSection>
    {dialog}
  </ScreenContent>;
}
