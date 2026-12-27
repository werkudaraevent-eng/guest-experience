"use client";

import { useState } from "react";
import { Bell, CircleCheck, Download, Eraser, EyeOff, Hourglass, ListChecks, Lock, LockOpen, Megaphone, SlidersHorizontal, Timer } from "lucide-react";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Button, Card, CardHead, ConfirmDialog, EmptyState, List, ListRow, Pill, SectionHeader, Sheet, SwitchRow, TextLink, useToast } from "@/components/main-wam/ui";
import { dayClock } from "@/lib/main-wam/panitia/format";
import { resultLine, waitingCount, type ChoiceManagePatch, type ChoiceResult } from "@/lib/main-wam/pilihan";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { errorText, panitiaRequest, usePanitiaApi } from "../panitia/api";
import { CountBar } from "./ChoiceScreen";
import css from "./pilihan.module.css";

/*
 * Hasil pilihan (panitia, FigCraft batch9az): every choice sent with an announcement, its numbers per
 * option, who has not answered yet (Ingatkan), Tutup pilihan, and Unduh daftar (CSV for the kitchen,
 * the hotel or a vendor). One choice can also be shown to or hidden from the peserta (with or without
 * a notification), opened again, emptied after a trial, and its quota changed (Atur kuota). Panitia
 * screens stay Indonesian.
 */

/** "Dibuka · tutup Sel, 6 Jan · 18.00", "Nonaktif" or "Ditutup". */
function StatusPill({ result, now }: { result: ChoiceResult; now: Date }) {
  if (!result.active) return <Pill icon={<EyeOff />}>Nonaktif</Pill>;
  return result.closed
    ? <Pill tone="success" icon={<CircleCheck />}>Ditutup</Pill>
    : <Pill tone="primary" icon={<Timer />}>{`Dibuka · tutup ${dayClock(result.closesAt, now)}`}</Pill>;
}

type Asking = "aktif" | "kabari" | "kosongkan" | null;

/** The actions of one choice: Ingatkan (who has not answered), Unduh daftar, Tutup pilihan (asks first); `manage` is the part only its own page has. */
function useChoiceActions(onChange: (next: ChoiceResult) => void) {
  const toast = useToast();
  const api = usePanitiaApi();
  const [busy, setBusy] = useState<string | null>(null);
  const [closing, setClosing] = useState<ChoiceResult | null>(null);
  const [asking, setAsking] = useState<Asking>(null);
  const [notify, setNotify] = useState(false);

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

  /** Aktifkan, Nonaktifkan, Kirim notifikasi, Kosongkan jawaban. */
  async function change(result: ChoiceResult, patch: ChoiceManagePatch, done: string) {
    if (busy) return;
    setBusy(patch.action);
    try {
      const answer = await panitiaRequest<{ result: ChoiceResult; notified?: number | null }>(mainWamApi.choiceManage(result.id), { method: "PATCH", json: patch });
      onChange(answer.result);
      const asked = patch.action === "aktif" && patch.notify;
      if (asked && !answer.notified) toast.show({ text: "Pilihan aktif, tetapi notifikasinya belum terkirim. Coba Kirim notifikasi lagi.", tone: "error" });
      else toast.show({ text: asked ? `Notifikasi terkirim ke ${answer.notified} orang` : done, tone: "success" });
      api.refresh();
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
    } finally { setAsking(null); setBusy(null); }
  }

  /** Tampil untuk peserta, Atur kuota, and the rest that changes the choice itself. */
  const manage = (result: ChoiceResult) => {
    if (!result.editable) return null;
    const who = result.testing ? "Aplikasi masih mode uji, jadi hanya penguji yang melihat dan menerimanya." : `Tampil di Beranda ${result.reached} orang.`;
    const open = result.active && !result.closed;
    return <>
      <SwitchRow title="Tampil untuk peserta" sub={result.active ? (result.testing ? "Aktif. Selama mode uji hanya penguji yang melihat." : "Aktif di Beranda peserta.") : "Nonaktif. Peserta tidak melihatnya."} checked={result.active} disabled={!!busy}
        onChange={next => { if (next) { setNotify(false); setAsking("aktif"); } else void change(result, { action: "nonaktif" }, "Pilihan nonaktif"); }} />
      <Button block variant={open ? "primary" : "secondary"} icon={<SlidersHorizontal />} href={mainWamPath.choiceEdit(result.id)}>Atur kuota</Button>
      {result.active && result.closed && <Button block variant="secondary" icon={<LockOpen />} onClick={() => { setNotify(false); setAsking("aktif"); }} disabled={!!busy}>Buka lagi</Button>}
      {open && result.answered === 0 && <Button block variant="secondary" icon={<Bell />} onClick={() => setAsking("kabari")} disabled={!!busy}>Kirim notifikasi</Button>}
      <Sheet open={asking === "aktif"} onClose={() => setAsking(null)} title={result.active ? "Buka lagi pilihan ini?" : "Aktifkan pilihan ini?"} subtitle={who}
        footer={<Button block loading={busy === "aktif"} loadingLabel="Mengaktifkan…" onClick={() => change(result, { action: "aktif", notify }, "Pilihan aktif")}>{notify ? "Aktifkan dan kirim notifikasi" : "Aktifkan"}</Button>}>
        <List><SwitchRow inList title="Kirim notifikasi" sub={notify ? "Masuk ke lonceng dan HP mereka sekarang." : "Tanpa notifikasi. Bisa dikirim nanti."} checked={notify} onChange={setNotify} /></List>
      </Sheet>
      <ConfirmDialog open={asking === "kabari"} onCancel={() => setAsking(null)} onConfirm={() => change(result, { action: "aktif", notify: true }, "Pilihan aktif")} busy={busy === "aktif"} busyLabel="Mengirim…"
        title="Kirim notifikasi sekarang?" body={result.testing ? "Aplikasi masih mode uji, jadi hanya penguji yang menerimanya." : `Masuk ke lonceng dan HP ${result.reached} orang.`} confirmLabel="Kirim notifikasi" />
      <ConfirmDialog open={asking === "kosongkan"} onCancel={() => setAsking(null)} onConfirm={() => change(result, { action: "kosongkan" }, "Jawaban dikosongkan")} busy={busy === "kosongkan"} busyLabel="Mengosongkan…"
        tone="danger" icon={<Eraser />} title="Kosongkan semua jawaban?" body={`Pilihan ${result.answered} orang dihapus dan tempatnya kosong lagi. Tidak bisa dikembalikan.`} confirmLabel="Kosongkan" />
    </>;
  };
  /** Kosongkan jawaban, last on the page: for after a trial. */
  const empty = (result: ChoiceResult) => result.editable && result.answered > 0
    ? <Button block variant="danger-text" icon={<Eraser />} onClick={() => setAsking("kosongkan")} disabled={!!busy}>Kosongkan semua jawaban</Button> : null;

  const buttons = (result: ChoiceResult) => {
    const waiting = waitingCount(result);
    // On its own page a choice nobody has answered offers Kirim notifikasi; a reminder comes after that.
    return <>
      {!result.closed && result.active && waiting > 0 && !(result.forAll && result.answered === 0) && <Button block variant="secondary" icon={<Bell />} loading={busy === `ingatkan-${result.id}`} loadingLabel="Mengirim…" onClick={() => remind(result)}>{`Ingatkan ${waiting} orang`}</Button>}
      <Button block variant={result.closed && result.active ? "primary" : "secondary"} icon={<Download />} href={mainWamApi.choiceExport(result.id)} external>Unduh daftar</Button>
      {!result.closed && result.active && <Button block variant="text" icon={<Lock />} onClick={() => setClosing(result)} disabled={!!busy}>Tutup pilihan</Button>}
    </>;
  };

  const dialog = <ConfirmDialog open={closing !== null} onCancel={() => setClosing(null)} onConfirm={close} busy={!!busy && busy.startsWith("tutup-")} busyLabel="Menutup…"
    title="Tutup pilihan sekarang?" body={closing ? `Sesudah ditutup, peserta tidak bisa memilih atau mengubah. ${waitingCount(closing)} orang belum memilih.` : ""} confirmLabel="Tutup pilihan" />;

  return { buttons, dialog, manage, empty };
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
  const ordered = [...choices].sort((a, b) => Number(a.closed || !a.active) - Number(b.closed || !b.active) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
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
  const { buttons, dialog, manage, empty } = useChoiceActions(setResult);
  return <ScreenContent>
    <Card as="section" aria-labelledby="mw-hasil-judul">
      <div className={css.home}>
        <div className={css.resultHead}>
          <h2 id="mw-hasil-judul" className={css.resultTitle}>{result.title}</h2>
          <StatusPill result={result} now={now} />
        </div>
        <p className={css.text}>{[result.mode === "satu" ? "Pilih satu" : `Pilih paling banyak ${result.maxPicks}`, result.audience, result.total !== null ? `total ${result.total} tempat` : "", result.by ? `${result.forAll ? "dibuat" : "dikirim"} ${result.by}` : ""].filter(Boolean).join(" · ")}</p>
        <Summary result={result} />
        {manage(result)}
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
    {empty(result)}
    {dialog}
  </ScreenContent>;
}
