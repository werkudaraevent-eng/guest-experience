"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Shuffle } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { slotName, SportTables } from "@/components/main-wam/lomba/SportTables";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, GroupBadge, List, ListRow, Pill, SectionHeader, Segmented, Sheet, useToast } from "@/components/main-wam/ui";
import { begun, byTime, expectedTeams, NO_PLAY, poolsOpen, rulesOf, SLOTS, splitPools, TEAMS, timeText, type Pools, type Slot } from "@/lib/main-wam/lomba";
import type { OlympicsBoard, ScoreGroup } from "@/lib/main-wam/nilai";
import { mainWamApi } from "@/lib/routes";
import { useLiveRefresh, useServerState } from "../api";
import { DirectSheet } from "./DirectSheet";
import css from "./nilai.module.css";
import { ScoreSheet } from "./ScoreSheet";
import { useBouts } from "./useBouts";

const POLL_MS = 10_000;
/** How far the server's clock is ahead of this phone's. */
const skewOf = ({ now }: OlympicsBoard) => (now === undefined ? 0 : now - Date.now());

/**
 * The matches of one sport of Gelanggang Nusantara (owner, 29 Dec 2026: "Timer & Skor checker untuk intern"): the draw,
 * then every match in the order it is played, each with its score and clock. Who goes through and who is juara follow
 * from the scores; everyone sees them on their own phone. Or without the live score: "Isi langsung" takes who won, match by
 * match (owner, 30 Dec 2026), where the panitia (`direct`) start.
 */
export function SportScreen({ initial, sportId, direct = false }: { initial: OlympicsBoard; sportId: string; direct?: boolean }) {
  const t = useT();
  const [board, setBoard] = useServerState(initial);
  // Only the clock of a match another phone runs needs it: known once this page is on this device.
  const [skew, setSkew] = useState(0);
  const [open, setOpen] = useState<Slot | null>(null);
  const [last, setLast] = useState<Slot | null>(null);
  const [way, setWay] = useState<"catat" | "langsung">(direct ? "langsung" : "catat");
  const [drawing, setDrawing] = useState(false);
  const [stale, setStale] = useState(false);
  const { groups, locked } = board;
  const sport = board.sports.find(item => item.id === sportId);
  const play = sport?.play ?? NO_PLAY;
  const rules = sport ? rulesOf(sport) : null;

  const reload = useCallback(() => {
    mwRequest<OlympicsBoard>(mainWamApi.olympics).then(({ data }) => { setSkew(skewOf(data)); setBoard(data); setStale(false); }).catch(() => setStale(true));
  }, [setBoard]);
  useLiveRefresh(reload, POLL_MS, drawing);
  useEffect(() => { const timer = window.setTimeout(() => setSkew(skewOf(initial)), 0); return () => window.clearTimeout(timer); }, [initial]);
  const { boutOf, local, waiting, trouble, change } = useBouts({ sportId, play, skew, reload });

  if (!sport || !rules) return <ScreenContent><Banner tone="info" title="Cabang ini sudah dihapus">Kembali ke daftar cabang.</Banner></ScreenContent>;
  const nameOf = (id: string) => groups.find(group => group.id === id)?.name ?? "";
  const swim = rules.kind === "waktu";
  const rounds: { title: string; sub?: string; slots: Slot[] }[] = swim
    ? [{ title: "Heat", sub: "Tiga waktu tercepat lanjut ke final.", slots: ["h1", "h2"] }, { title: "Final", slots: ["f"] }]
    : [{ title: "Penyisihan", sub: "Dua teratas tiap pool ke semifinal.", slots: SLOTS.skor.slice(0, 6) as Slot[] }, { title: "Semifinal", slots: ["s1", "s2"] }, { title: "Final", slots: ["p3", "f"] }];

  // A match with only its winner has no score to go on with, so it opens as it was filled in.
  const plain = way === "langsung" || (last !== null && !!boutOf(last)?.order);
  const row = (slot: Slot) => {
    const bout = local.bouts[slot], expected = expectedTeams(local, slot);
    const teams = begun(bout) ? bout.teams : expected;
    const unsaved = waiting.includes(slot);
    const score = begun(bout) && !swim && !bout.order ? bout.marks.join(" : ") : undefined;
    const best = begun(bout) && swim && bout.done ? byTime([bout])[0]?.ms ?? null : null;
    return <ListRow key={slot} title={teams ? teams.map(nameOf).join(swim ? ", " : " lawan ") : "Menunggu hasil sebelumnya"} sub={begun(bout) && bout.order ? `${slotName(t, slot)}, ${nameOf(bout.order[0])} ${swim ? "pertama" : "menang"}` : slotName(t, slot)}
      value={score ?? (best !== null ? timeText(best) : undefined)}
      trailing={unsaved ? <Pill tone="warning">Menyimpan</Pill> : begun(bout) ? <Pill tone={bout.done ? "success" : "active"} dot={!bout.done} pulse={!bout.done && bout.at !== null}>{bout.done ? "Selesai" : bout.at === null ? "Jeda" : "Main"}</Pill> : undefined}
      disabled={locked && !begun(bout)} onClick={() => { setLast(slot); setOpen(slot); }} />;
  };

  return <>
    <ScreenContent>
      <SectionHeader title={sport.name} sub={swim ? "Dua heat, lalu final. Waktunya diukur di HP ini." : `Sampai ${rules.target} poin, paling lama ${rules.minutes} menit.`} />
      {(stale || (trouble && !trouble.lost)) && <Banner tone="offline" title="Sambungan terputus">{waiting.length ? "Skor aman di HP ini dan dikirim lagi otomatis. Jangan tutup layar ini." : "Isi layar ini mungkin belum yang terbaru."}</Banner>}
      {trouble?.lost && <Banner tone="warning">{trouble.text}</Banner>}
      {locked && <Banner tone="warning" title="Skor sudah dikunci">Buka kuncinya di Admin untuk mengubah skor.</Banner>}
      {sport.typed && <Banner tone="warning" title="Juara cabang ini diisi manual">Skor di sini tidak mengubah juaranya, sampai isian manualnya dikosongkan.</Banner>}

      {!play.pools
        ? <Card as="section" className={css.card} aria-label="Pembagian">
          <h3 className={css.name}>{swim ? "Bagi dua heat dulu" : "Bagi dua pool dulu"}</h3>
          <p className={css.note}>Enam kelompok dibagi dua, tiga tiap {swim ? "heat" : "pool"}. Setelah itu daftar pertandingannya muncul.</p>
          {!locked && <Button block onClick={() => setDrawing(true)}>Atur pembagian</Button>}
        </Card>
        : <>
          <Segmented label="Cara mengisi" value={way} onChange={setWay} options={[{ value: "catat", label: "Catat skor" }, { value: "langsung", label: "Isi langsung" }]} />
          <p className={css.note}>{way === "catat" ? `Untuk di lapangan: ${swim ? "stopwatch" : "skor dan timer"} berjalan, peserta mengikutinya langsung.` : `Ketuk pertandingannya, lalu pilih yang menang. ${swim ? "Waktunya" : "Skornya"} boleh dikosongkan.`}</p>
          {rounds.map(round => <section key={round.title} className={css.section} aria-label={round.title}>
            <SectionHeader level={3} title={round.title} sub={round.sub} />
            <List inset={16} label={round.title}>{round.slots.map(row)}</List>
          </section>)}
          <section className={css.section} aria-label="Klasemen cabang">
            <SectionHeader level={3} title="Klasemen cabang" />
            <Card><SportTables rules={rules} play={local} groups={groups} /></Card>
          </section>
          {!locked && poolsOpen(local) && <Button block variant="secondary" onClick={() => setDrawing(true)}>Ubah pembagian</Button>}
        </>}
    </ScreenContent>

    {last && plain && <DirectSheet key={`${last}-${open !== null}`} open={open !== null} slot={last} title={`${slotName(t, last)}, ${sport.name}`} rules={rules} play={local} bout={boutOf(last)} groups={groups} locked={locked}
      onSave={bout => change(last, bout)} onClose={() => setOpen(null)} />}
    {last && !plain && <ScoreSheet key={last} open={open !== null} slot={last} title={`${slotName(t, last)}, ${sport.name}`} rules={rules} play={local} bout={boutOf(last)} groups={groups} locked={locked}
      saving={waiting.includes(last)} offline={!!trouble && !trouble.lost} onChange={bout => change(last, bout)} onClose={() => setOpen(null)} />}
    <PoolSheet key={String(drawing)} open={drawing} swim={swim} sportId={sportId} pools={play.pools} groups={groups} onClose={() => setDrawing(false)} onSaved={data => { setBoard(data); setDrawing(false); }} />
  </>;
}

/** Six kelompok, each in A or B; "Acak" draws them. */
function PoolSheet({ open, swim, sportId, pools, groups, onClose, onSaved }: { open: boolean; swim: boolean; sportId: string; pools: Pools | null; groups: ScoreGroup[]; onClose: () => void; onSaved: (board: OlympicsBoard) => void }) {
  const toast = useToast();
  const ids = useMemo(() => groups.map(group => group.id), [groups]);
  const [order, setOrder] = useState(() => { const [a, b] = pools ?? splitPools(ids); return { a, b }; });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const names = swim ? ["Heat 1", "Heat 2"] : ["Pool A", "Pool B"];
  const move = (id: string, to: "a" | "b") => setOrder(({ a, b }) => ({ a: to === "a" ? [...a.filter(item => item !== id), id] : a.filter(item => item !== id), b: to === "b" ? [...b.filter(item => item !== id), id] : b.filter(item => item !== id) }));
  const even = order.a.length === TEAMS / 2 && order.b.length === TEAMS / 2;

  function shuffle() {
    const mixed = [...ids];
    for (let i = mixed.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
    const [a, b] = splitPools(mixed);
    setOrder({ a, b });
  }
  async function save() {
    if (busy || !even) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await mwRequest<OlympicsBoard>(mainWamApi.sportPools, { method: "PUT", json: { sportId, pools: [order.a, order.b] } });
      onSaved(data);
      toast.show({ text: "Pembagian disimpan", tone: "success" });
    } catch (problem) { setError(failText(problem)); setBusy(false); }
  }

  return <Sheet open={open} onClose={onClose} locked={busy} title="Atur pembagian" subtitle="Setelah disimpan, peserta juga melihatnya."
    footer={<Button block loading={busy} loadingLabel="Menyimpan" disabled={!even} onClick={save}>Simpan pembagian</Button>}>
    <div className={css.form}>
      <Button block variant="tonal" icon={<Shuffle />} onClick={shuffle}>Acak</Button>
      <ul className={css.draw}>
        {groups.map(group => <li key={group.id}><GroupBadge number={group.number} size="s" /><span className={css.drawName}>{group.name}</span>
          <Segmented label={`Tempat ${group.name}`} value={order.a.includes(group.id) ? "a" : "b"} onChange={to => move(group.id, to)} options={[{ value: "a", label: names[0] }, { value: "b", label: names[1] }]} /></li>)}
      </ul>
      {!even && <p className={css.note} role="status">{names[0]} berisi {order.a.length}, {names[1]} berisi {order.b.length}. Harus tiga dan tiga.</p>}
      {error && <p className={css.error} role="alert">{error}</p>}
    </div>
  </Sheet>;
}
