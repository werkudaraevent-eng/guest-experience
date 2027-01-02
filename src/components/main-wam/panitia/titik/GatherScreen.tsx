"use client";

import { useCallback, useState } from "react";
import { CircleCheck, ClipboardList, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, Button, ConfirmDialog, EmptyState, List, ListRow, SectionHeader, Segmented, Sheet, SrOnly, SwitchRow, Text, TextField, useToast } from "@/components/main-wam/ui";
import type { KnownPoint } from "@/lib/main-wam/momen/place";
import { searchAttendees } from "@/lib/main-wam/panitia/attendance";
import { clock, count } from "@/lib/main-wam/panitia/format";
import { arrivedRows, awaySections, GATHER_HOURS, gatherLine, likelySession, runWhen, sessionLabel, type GatherAction, type GatherBoard, type GatherPoint, type GatherRow } from "@/lib/main-wam/titik";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useLiveRefresh, useServerState } from "../api";
import { Bar, EmptyBlock } from "../parts";
import shared from "../panitia.module.css";
import { NewPoint } from "./NewPoint";
import css from "./gather.module.css";

const POLL_MS = 15_000;
type Hours = `${(typeof GATHER_HOURS)[number]}`;

/**
 * Titik kumpul: save a place, turn it on, then watch who is there and where the others are (owner, 2 Jan 2027). The phones
 * report by themselves (GatherWatch); who has no usable phone is recorded here by hand.
 */
export function GatherScreen({ initial, known }: { initial: GatherBoard; known: KnownPoint[] }) {
  const toast = useToast();
  const [board, setBoard] = useServerState(initial);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<"belum" | "sampai">("belum");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [starting, setStarting] = useState<GatherPoint | null>(null);
  const [hours, setHours] = useState<Hours>("2");
  const [notify, setNotify] = useState(true);
  const [session, setSession] = useState("");
  const [dropping, setDropping] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [undoing, setUndoing] = useState<GatherRow | null>(null);

  const { run, rows, points, history, sessions } = board;
  /** An earlier run is on screen: asked for by its id, so the poll keeps it there. */
  const past = run && !run.open ? run.id : undefined;
  const load = useCallback(async (id?: string) => {
    try { setBoard((await mwRequest<GatherBoard>(mainWamApi.gatherControl(id))).data); setStale(false); } catch { setStale(true); }
  }, [setBoard]);
  const poll = useCallback(() => void load(past), [load, past]);
  useLiveRefresh(poll, POLL_MS, busy !== null);

  async function act(action: GatherAction, key: string = action.action): Promise<boolean> {
    if (busy) return false;
    setBusy(key);
    try {
      const { data, message } = await mwRequest<GatherBoard>(mainWamApi.gatherControl(action.action === "hadir" ? past : undefined), { method: "POST", json: action });
      setBoard(data);
      toast.show({ text: message, tone: "success" });
      return true;
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      return false;
    } finally { setBusy(null); }
  }
  const start = (point: GatherPoint) => { setSession(likelySession(sessions, new Date()) ?? ""); setStarting(point); };
  const show = (id?: string) => { setQuery(""); setTab("belum"); void load(id); window.scrollTo?.({ top: 0 }); };

  if (!board.migrated) return <ScreenContent><Banner tone="info" title="Menunggu pembaruan sistem">Titik kumpul aktif setelah pembaruan sistem dijalankan.</Banner></ScreenContent>;

  const arrived = arrivedRows(rows);
  const away = rows.length - arrived.length;
  const found = searchAttendees(rows, query);
  const percent = rows.length ? Math.round((arrived.length / rows.length) * 100) : 0;
  const sections = tab === "belum" ? awaySections(found) : [{ key: "sampai", title: "", rows: arrivedRows(found) }].filter(section => section.rows.length);
  const openRun = run?.open ? run : null;

  return <ScreenContent>
    {stale && <Banner tone="offline" title="Sambungan terputus">Daftar ini mungkin belum yang terbaru.</Banner>}

    {run && <>
      <div className={shared.summary}>
        <Text as="h2" variant="title">{run.name}</Text>
        <Text>{`${count(arrived.length)} dari ${count(rows.length)} sudah sampai`}</Text>
        <Bar value={percent} label={`${percent}% sudah sampai`} />
        <Text variant="caption" color="2">{run.open ? `${run.session ? `${run.session}. ` : ""}Jarak ${run.radiusM} m, aktif sampai jam ${clock(run.closesAt)}` : `Selesai. ${runWhen(run)}`}</Text>
      </div>
      {run.open
        ? <Button variant="secondary" block disabled={busy !== null} onClick={() => setFinishing(true)}>Selesaikan titik</Button>
        : <div className={css.past}>
          <Button variant="secondary" block onClick={() => show()}>Tutup riwayat ini</Button>
          <Button variant="text" block icon={<Trash2 />} disabled={busy !== null} onClick={() => setDropping(true)}>Hapus dari riwayat</Button>
        </div>}
      <div className={shared.tools}>
        <Segmented label="Tampilkan" value={tab} onChange={setTab} options={[{ value: "belum", label: `Belum sampai (${count(away)})` }, { value: "sampai", label: `Sampai (${count(arrived.length)})` }]} />
        <TextField label={<SrOnly>Cari nama</SrOnly>} className={shared.noLabel} search icon={<Search />} placeholder="Cari nama" value={query} onChange={event => setQuery(event.target.value)} type="search" enterKeyHint="search" autoComplete="off" />
        {sections.map(section => <section key={section.key} className={css.place} aria-label={section.title || "Sudah sampai"}>
          {section.title && <h3>{section.title} <span>{count(section.rows.length)}</span></h3>}
          <List label={section.title || "Sudah sampai"}>
            {section.rows.map(person => person.arrivedAt
              ? <ListRow key={person.id} leading={<Avatar name={person.name} photo={person.photo} />} title={person.name} sub={gatherLine(person)} chevron={false}
                trailing={<CircleCheck className={shared.ok} role="img" aria-label="Sudah sampai" />} {...(person.method === "manual" ? { onClick: () => setUndoing(person), spoken: ", ketuk untuk membatalkan" } : {})} />
              : <ListRow key={person.id} className={shared.person} leading={<Avatar name={person.name} photo={person.photo} />} title={person.name} sub={gatherLine(person)}
                trailing={<Button size="m" variant="secondary" loading={busy === person.id} disabled={busy !== null && busy !== person.id} aria-label={`Catat sampai ${person.name}`}
                  onClick={() => void act({ action: "hadir", runId: run.id, employeeId: person.id, present: true }, person.id)}>Catat</Button>} />)}
          </List>
        </section>)}
        {!sections.length && (query.trim() ? <EmptyBlock icon={<Search />} title="Tidak ada nama yang cocok." level={3} />
          : tab === "belum" ? <EmptyBlock icon={<CircleCheck />} tone="success" title="Semua sudah sampai." level={3} />
            : <EmptyBlock icon={<MapPin />} title="Belum ada yang sampai." level={3} />)}
      </div>
    </>}

    <section className={css.section}>
      {run || points.length > 0 ? <SectionHeader title={openRun ? "Ganti titik" : "Titik tersimpan"} />
        : <EmptyState icon={<MapPin />} size="s" title="Belum ada titik">Simpan stasiun, lobi hotel, atau tempat lain, lalu aktifkan saat rombongan berkumpul.</EmptyState>}
      {points.length > 0 && <List label="Titik tersimpan">
        {points.map(point => <ListRow key={point.id} className={shared.person} title={point.name} sub={`Jarak ${point.radiusM} m`}
          trailing={openRun?.pointId === point.id ? <span className={css.on}>Aktif</span>
            : <Button size="m" disabled={busy !== null} aria-label={`Aktifkan ${point.name}`} onClick={() => start(point)}>Aktifkan</Button>} />)}
      </List>}
      <Button block variant={points.length ? "tonal" : "primary"} icon={<Plus />} onClick={() => setAdding(true)}>Tambah titik</Button>
    </section>

    {history.length > 0 && !past && <section className={css.section}>
      <SectionHeader title="Riwayat" />
      <List label="Riwayat">{history.map(item => <ListRow key={item.id} title={item.name} sub={runWhen(item)} onClick={() => show(item.id)} />)}</List>
      <Button block variant="tonal" icon={<ClipboardList />} href={mainWamPath.gatherHistory}>Rekap per orang</Button>
    </section>}

    <NewPoint open={adding} known={known} busy={busy === "simpan"} onClose={() => setAdding(false)} onSave={async input => { if (await act({ action: "simpan", ...input })) setAdding(false); }} />

    <Sheet open={!!starting} onClose={() => setStarting(null)} locked={busy !== null} title={`Aktifkan ${starting?.name ?? ""}`}
      footer={<Button block loading={busy === "aktifkan"} onClick={async () => { if (starting && await act({ action: "aktifkan", pointId: starting.id, hours: Number(hours) as (typeof GATHER_HOURS)[number], notify, sessionId: session || null })) { setStarting(null); setTab("belum"); } }}>Aktifkan titik</Button>}>
      <div className={css.form}>
        {openRun && <Banner tone="warning">{`${openRun.name} akan diselesaikan. Hanya satu titik yang bisa aktif.`}</Banner>}
        {sessions.length > 0 && <label className={css.field}><span>Untuk sesi</span>
          <select className={css.select} value={session} onChange={event => setSession(event.target.value)}>
            {sessions.map(item => <option key={item.id} value={item.id}>{sessionLabel(item)}</option>)}
            <option value="">Tanpa sesi</option>
          </select></label>}
        <div className={css.field}><span>Selesai sendiri setelah</span>
          <Segmented label="Selesai sendiri setelah" value={hours} onChange={setHours} options={GATHER_HOURS.map(value => ({ value: `${value}` as Hours, label: `${value} jam` }))} /></div>
        <SwitchRow title="Kirim notifikasi ke peserta" sub="Meminta mereka membuka aplikasi dan mengizinkan lokasi." checked={notify} onChange={setNotify} />
        <p className={css.note}>Lokasi terbaca saat peserta membuka aplikasi atau pindah menu. HP yang tidak membuka aplikasi tidak terbaca.</p>
        <Button variant="text" icon={<Trash2 />} disabled={busy !== null} onClick={async () => { if (starting && await act({ action: "hapus", pointId: starting.id })) setStarting(null); }}>Hapus dari daftar</Button>
      </div>
    </Sheet>
    <ConfirmDialog open={finishing} onCancel={() => setFinishing(false)} busy={busy === "selesai"} busyLabel="Menyimpan…" title={`Selesaikan ${openRun?.name ?? "titik"}?`}
      body="HP peserta berhenti membaca lokasi. Daftarnya tetap ada di Riwayat." confirmLabel="Selesaikan titik"
      onConfirm={async () => { if (openRun) await act({ action: "selesai", runId: openRun.id }); setFinishing(false); }} />
    <ConfirmDialog open={dropping} onCancel={() => setDropping(false)} busy={busy === "buang"} busyLabel="Menghapus…" title={`Hapus ${run?.name ?? "titik"} dari riwayat?`}
      body="Untuk titik percobaan. Absen di titik ini tidak ikut dihitung di rekap per orang." confirmLabel="Hapus dari riwayat"
      onConfirm={async () => { if (past) { const done = await act({ action: "buang", runId: past }); if (done) show(); } setDropping(false); }} />
    <ConfirmDialog open={!!undoing} onCancel={() => setUndoing(null)} busy={busy !== null} busyLabel="Menyimpan…" title={`Batalkan catatan ${undoing?.name ?? ""}?`} body="Orang ini kembali ke Belum sampai." confirmLabel="Batalkan catatan" cancelLabel="Kembali"
      onConfirm={async () => { if (run && undoing) await act({ action: "hadir", runId: run.id, employeeId: undoing.id, present: false }, undoing.id); setUndoing(null); }} />
  </ScreenContent>;
}
