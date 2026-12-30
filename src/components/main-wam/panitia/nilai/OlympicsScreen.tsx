"use client";

import { useEffect, useState } from "react";
import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, GroupBadge, IconButton, List, ListRow, Pill, SectionHeader, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { canPlay } from "@/lib/main-wam/lomba";
import { MEDALS, NO_WINNERS, olympicsDone, olympicsRows, SPORT_NAME_MAX, SPORTS_MAX, setupSchema, type OlympicsBoard, type Sport, type Winners } from "@/lib/main-wam/nilai";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useServerState } from "../api";
import css from "./nilai.module.css";

const POLL_MS = 15_000;
const number = (value: number) => value.toLocaleString("id-ID");

/**
 * Gelanggang Nusantara (owner, 29 Dec 2026): whoever is at a court keeps the score there (SportScreen), or fills in juara 1, 2 and 3 of that sport by hand; the app adds the
 * sports up to three juara umum, who get the points. `manages` (Panitia WAM): may change the points and the sports.
 * Several phones fill it in at once, so it reads itself again while no sheet is open.
 */
export function OlympicsScreen({ initial, manages }: { initial: OlympicsBoard; manages: boolean }) {
  const [board, setBoard] = useServerState(initial);
  const [sportId, setSportId] = useState<string | null>(null);
  const [filling, setFilling] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [stale, setStale] = useState(false);
  const { groups, sports, points, locked, manual } = board;
  const nameOf = (id: string | null) => groups.find(group => group.id === id);
  const done = olympicsDone(sports);
  const ready = sports.filter(sport => sport.winners.every(Boolean)).length;
  const editing = filling || arranging;

  useEffect(() => {
    if (editing) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<OlympicsBoard>(mainWamApi.olympics).then(({ data }) => { if (live) { setBoard(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [editing, setBoard]);

  if (!groups.length) return <ScreenContent><Banner tone="info" title="Kelompok belum disiapkan">Setelah Admin mengisi kelompok, juara bisa diisi di sini.</Banner></ScreenContent>;
  const sport = sports.find(item => item.id === sportId);

  return <>
    <ScreenContent>
      {stale && <Banner tone="offline" title="Sambungan terputus">Isi layar ini mungkin belum yang terbaru.</Banner>}
      {locked && <Banner tone="warning" title="Skor sudah dikunci">Buka kuncinya di Admin untuk mengubah juara.</Banner>}
      {manual && <Banner tone="warning" title="Klasemen memakai nilai manual">Juara di layar ini tidak dihitung selama nilai manual Gelanggang Nusantara terisi.</Banner>}

      <section className={css.section} aria-labelledby="mw-cabang">
        <SectionHeader title={<span id="mw-cabang">Juara tiap cabang</span>} sub={`${ready} dari ${sports.length} cabang sudah lengkap`} />
        <p className={css.note}>Isi hasil tiap pertandingan, lalu juaranya terisi sendiri. Skornya bisa dicatat langsung di lapangan, atau cukup pilih yang menang.</p>
        {sports.map(sport => {
          const { id, name, winners, typed } = sport;
          const empty = !winners.some(Boolean), plays = canPlay(sport, groups);
          return <Card key={id} as="section" aria-label={name} className={css.card}>
            <h3 className={css.name}>{name}</h3>
            {!empty && <ol className={css.rows}>
              {winners.map((winner, index) => {
                const group = nameOf(winner);
                return <li key={index} className={css.row}><span className={css.place}>Juara {index + 1}</span>{group ? <><GroupBadge number={group.number} size="s" /><span>{group.name}</span></> : <span className={css.empty}>Belum diisi</span>}</li>;
              })}
            </ol>}
            {!empty && plays && <p className={css.note}>{typed ? "Diisi manual, jadi skor tidak mengubahnya." : "Dihitung dari skor."}</p>}
            {plays && <Button block size="m" href={mainWamPath.sportControl(id)} aria-label={`${locked ? "Lihat" : manages ? "Isi" : "Catat"} ${locked || manages ? "hasil" : "skor"} ${name}`}>{locked ? "Lihat hasil" : manages ? "Isi hasil pertandingan" : "Catat skor"}</Button>}
            {!locked && <Button block size="m" variant={plays ? "text" : empty ? "primary" : "secondary"} onClick={() => { setSportId(id); setFilling(true); }} aria-label={`${empty ? "Isi" : "Ubah"} juara ${name}`}>{empty ? (plays ? "Isi juara saja" : "Isi juara") : "Ubah juara"}</Button>}
          </Card>;
        })}
      </section>

      <section className={css.section} aria-labelledby="mw-umum">
        <SectionHeader title={<span id="mw-umum">Juara umum</span>} sub={done ? (manual ? "Tidak dihitung, nilai manual sedang dipakai" : "Poinnya sudah masuk Klasemen") : "Sementara. Poin masuk Klasemen setelah semua cabang lengkap."} />
        <List label="Juara umum">
          {olympicsRows(board).map(group => <ListRow key={group.id} leading={<GroupBadge number={group.number} />} title={group.name}
            sub={group.place ? `Nilai cabang ${group.medals}` : "Belum ada juara"}
            trailing={<>{group.place !== null && group.place <= 3 && <Pill tone={done ? "success" : "neutral"}>Juara {group.place}</Pill>}{done && <span className={css.value}>+{number(group.points)}</span>}</>} />)}
        </List>
        <p className={css.note}>Di tiap cabang, juara 1 bernilai {MEDALS[0]}, juara 2 bernilai {MEDALS[1]}, juara 3 bernilai {MEDALS[2]}. Kalau jumlahnya sama, yang lebih banyak juara 1 menang. Kalau masih sama, mereka berbagi juara dan poinnya.</p>
        <p className={css.note}>Poin Klasemen juara umum 1, 2, 3: {points.map(number).join(", ")}.</p>
        {manages && !locked && <Button block variant="secondary" icon={<SlidersHorizontal />} onClick={() => setArranging(true)}>Atur poin dan cabang</Button>}
        {manages && <Button block variant="text" href={mainWamPath.manualPoints}>Isi nilai manual</Button>}
      </section>
    </ScreenContent>

    <ResultSheet key={`${sportId}-${filling}`} open={filling} sport={sport} groups={groups} onClose={() => setFilling(false)} onSaved={data => { setBoard(data); setFilling(false); }} />
    <SetupSheet key={String(arranging)} open={arranging} board={board} onClose={() => setArranging(false)} onSaved={data => { setBoard(data); setArranging(false); }} />
  </>;
}

/** Three places, every kelompok under each: a tap picks, a tap on another place moves it there, a second tap clears it. */
function ResultSheet({ open, sport, groups, onClose, onSaved }: { open: boolean; sport: OlympicsBoard["sports"][number] | undefined; groups: OlympicsBoard["groups"]; onClose: () => void; onSaved: (board: OlympicsBoard) => void }) {
  const toast = useToast();
  const [winners, setWinners] = useState<Winners>(sport?.winners ?? NO_WINNERS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = (index: number, id: string) => setWinners(current => current.map((value, at) => (at === index ? (value === id ? null : id) : value === id ? null : value)) as Winners);

  async function save() {
    if (busy || !sport) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await mwRequest<OlympicsBoard>(mainWamApi.olympics, { method: "PUT", json: { sportId: sport.id, winners } });
      onSaved(data);
      toast.show({ text: `Juara ${sport.name} disimpan`, tone: "success" });
    } catch (problem) { setError(failText(problem)); setBusy(false); }
  }

  return <Sheet open={open} onClose={onClose} locked={busy} title={sport?.name ?? ""} subtitle={`Ketuk kelompok yang menang. Ketuk lagi untuk mengosongkan.${sport && canPlay(sport, groups) ? " Kalau semua kosong, juaranya mengikuti skor." : ""}`}
    footer={<Button block loading={busy} loadingLabel="Menyimpan" onClick={save}>Simpan juara</Button>}>
    {winners.map((winner, index) => <fieldset key={index} className={css.pick}>
      <legend>Juara {index + 1}</legend>
      <div className={css.teams}>
        {groups.map(group => <button key={group.id} type="button" className={css.team} aria-pressed={winner === group.id} data-taken={winner !== group.id && winners.includes(group.id) ? "" : undefined} disabled={busy} onClick={() => pick(index, group.id)}>
          <GroupBadge number={group.number} size="s" /><span>{group.name}</span>
        </button>)}
      </div>
    </fieldset>)}
    {error && <p className={css.error} role="alert">{error}</p>}
  </Sheet>;
}

const digits = (value: string) => value.replace(/\D/g, "").slice(0, 5);

function SetupSheet({ open, board, onClose, onSaved }: { open: boolean; board: OlympicsBoard; onClose: () => void; onSaved: (board: OlympicsBoard) => void }) {
  const toast = useToast();
  const [points, setPoints] = useState(() => board.points.map(String));
  const [sports, setSports] = useState<Sport[]>(() => board.sports.map(({ id, name }) => ({ id, name })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lost = board.sports.filter(sport => sport.winners.some(Boolean) && !sports.some(item => item.id === sport.id));

  async function save() {
    if (busy) return;
    const input = setupSchema.safeParse({ points: points.map(value => (value ? Number(value) : undefined)), sports });
    if (!input.success) { setError(input.error.issues[0].message); return; }
    setBusy(true);
    setError("");
    try {
      const { data } = await mwRequest<OlympicsBoard>(mainWamApi.olympicsSetup, { method: "PUT", json: input.data });
      onSaved(data);
      toast.show({ text: "Poin dan cabang disimpan", tone: "success" });
    } catch (problem) { setError(failText(problem)); setBusy(false); }
  }

  return <Sheet open={open} onClose={onClose} locked={busy} title="Poin dan cabang" footer={<Button block loading={busy} loadingLabel="Menyimpan" onClick={save}>Simpan</Button>}>
    <div className={css.form}>
      <SectionHeader level={3} title="Poin juara umum" sub="Masuk Klasemen, juga kalau juaranya sudah diisi." />
      <div className={css.three}>
        {points.map((value, index) => <TextField key={index} label={`Juara ${index + 1}`} inputMode="numeric" autoComplete="off" value={value} onChange={event => setPoints(points.map((old, at) => (at === index ? digits(event.target.value) : old)))} />)}
      </div>
      <SectionHeader level={3} title="Cabang" sub="Hapus cabang yang batal, supaya juara umum bisa dihitung." />
      {sports.map((sport, index) => <div key={sport.id} className={css.sport}>
        <TextField label={`Cabang ${index + 1}`} maxLength={SPORT_NAME_MAX} autoComplete="off" value={sport.name} onChange={event => setSports(sports.map(item => (item.id === sport.id ? { ...item, name: event.target.value } : item)))} />
        <IconButton icon={<Trash2 />} label={`Hapus ${sport.name || `cabang ${index + 1}`}`} disabled={sports.length === 1} onClick={() => setSports(sports.filter(item => item.id !== sport.id))} />
      </div>)}
      {sports.length < SPORTS_MAX && <Button variant="tonal" icon={<Plus />} onClick={() => setSports([...sports, { id: `c${Date.now().toString(36)}`, name: "" }])}>Tambah cabang</Button>}
      {lost.length > 0 && <Banner tone="warning">Juara {lost.map(sport => sport.name).join(", ")} tidak dihitung lagi sesudah disimpan.</Banner>}
      {error && <p className={css.error} role="alert">{error}</p>}
    </div>
  </Sheet>;
}
