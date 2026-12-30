"use client";

import { useCallback, useRef, useState } from "react";
import { useLiveRefresh } from "@/components/main-wam/panitia/api";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, GroupBadge, List, ListRow, Pill, Sheet, useToast } from "@/components/main-wam/ui";
import { clock } from "@/lib/main-wam/panitia/format";
import { hasRecapTv, keepRecapPhotos, RECAP_CONTROL, RECAP_TITLES, type RecapBoard, type RecapTeam } from "@/lib/main-wam/rekap";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import css from "../game.module.css";
import { RecapFacts, RecapTeamView } from "./RecapTeamView";
import own from "./rekap.module.css";

const subOf = (team: RecapTeam) => (team.waiting ? `${team.short}, ${team.waiting} foto menunggu dicek` : team.short);

/** Hasil dan rekap satu game (panitia): each kelompok's result and photos, also during the game, and Umumkan rekap once it is over. */
export function RecapControlScreen({ initial, openTeam = null }: { initial: RecapBoard; openTeam?: number | null }) {
  const [board, setBoard] = useState(initial);
  const [team, setTeam] = useState<number | null>(openTeam);
  const [asking, setAsking] = useState<"umumkan" | "tarik" | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { game, phase, told, blocked } = board;
  const url = mainWamApi.recap(game);
  const show = useCallback((next: RecapBoard) => setBoard(before => ({ ...next, teams: keepRecapPhotos(before.teams, next.teams) })), []);
  // A read asked before a press may answer after it: its board is already old then.
  const presses = useRef(0);
  const refresh = useCallback(() => {
    const asked = presses.current;
    mwRequest<RecapBoard>(url).then(({ data }) => { if (asked === presses.current) show(data); }).catch(() => undefined);
  }, [url, show]);
  useLiveRefresh(refresh, told && !told.onTv ? 4_000 : 15_000, busy || board.sample);

  async function send(action: "umumkan" | "tarik") {
    setAsking(null);
    if (board.sample) { toast.show({ text: "Data contoh. Tidak ada yang dikirim.", tone: "info" }); return; }
    setBusy(true);
    presses.current += 1;
    try {
      const { data, message } = await mwRequest<RecapBoard>(url, { method: "POST", json: { action } });
      show(data);
      toast.show({ text: message, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      refresh();
    } finally { setBusy(false); }
  }

  const opened = board.teams.find(item => item.number === team) ?? null;
  const photos = game === "night-bingo" || game === "wahana";
  const waiting = board.checks.some(check => check.wait) && photos;
  const tv = hasRecapTv(game);
  const announce = <section className={css.card} aria-labelledby="rekap-status">
    <div className={css.row}>
      <h2 id="rekap-status" className={css.heading}>{told ? "Rekap diumumkan" : "Rekap peserta"}</h2>
      <Pill tone={told ? "success" : phase === "jalan" ? "warning" : "neutral"}>{told ? clock(told.at) : phase === "jalan" ? "Masih berjalan" : phase === "belum" ? "Belum mulai" : board.closedAt ? `Tutup ${clock(board.closedAt)}` : "Selesai"}</Pill>
    </div>
    {told
      ? <p className={css.body}>{!tv ? "Peserta menerima notifikasi dan bisa membuka rekapnya di HP." : told.onTv ? "Layar TV sudah berganti. HP peserta menyusul 5 detik sesudahnya." : "Belum ada layar TV yang membukanya. HP peserta tetap menerima rekap paling lama 15 detik sesudah tombol ditekan."}</p>
      : <>
        <RecapFacts facts={board.checks} />
        {!blocked && <p className={own.mc}><b>Kalimat untuk MC.</b> {board.mc}</p>}
      </>}
    {waiting && !told && <Button block variant="secondary" href={mainWamPath.gameControl(RECAP_CONTROL[game])}>Periksa foto</Button>}
    {told ? <Button block variant="secondary" loading={busy} onClick={() => setAsking("tarik")}>Tarik kembali</Button>
      : <>
        <Button block loading={busy} disabled={!!blocked} onClick={() => setAsking("umumkan")}>Umumkan rekap</Button>
        <p className={css.body}>{blocked ?? "Tekan saat semua orang sudah berkumpul."}</p>
      </>}
  </section>;
  const results = <section className={css.stack} aria-labelledby="rekap-kelompok">
    <div>
      <h2 id="rekap-kelompok" className={css.heading}>Hasil per kelompok</h2>
      <p className={css.body}>{RECAP_TITLES[game]}. Ketuk kelompok untuk melihat {photos ? "foto dan nilainya" : "hasilnya"}.</p>
    </div>
    <List as="ul" label="Hasil per kelompok">
      {board.teams.map(item => <li key={item.number}>
        <ListRow leading={<GroupBadge number={item.number} />} title={item.name} sub={subOf(item)} onClick={() => setTeam(item.number)}
          trailing={item.finishedAt ? <Pill tone="success">Selesai {clock(item.finishedAt)}</Pill> : undefined} chevron />
      </li>)}
    </List>
  </section>;
  return <>
    <ScreenContent>
      {board.sample && <Banner tone="warning">Data contoh. Tidak ada yang dikirim ke peserta.</Banner>}
      {board.rehearsal && <Banner tone="info">Mode uji: rekap bisa dicoba sebelum harinya, dan hanya penguji yang menerimanya.</Banner>}
      {/* During the game the results are what is asked for; once it is over, the announcement is the next step. */}
      {phase === "selesai" ? <>{announce}{results}</> : <>{results}{announce}</>}
    </ScreenContent>
    <Sheet open={!!opened} onClose={() => setTeam(null)} title={opened ? `Hasil ${opened.name}` : "Hasil kelompok"}>
      {opened && <RecapTeamView key={opened.number} team={opened} />}
    </Sheet>
    <ConfirmDialog open={asking === "umumkan"} title="Umumkan rekap sekarang?" confirmLabel="Umumkan" cancelLabel="Belum"
      body={tv ? "Layar TV langsung menampilkan penutup. Lima detik kemudian semua peserta menerima notifikasi dan rekapnya." : "Semua peserta langsung menerima notifikasi dan rekapnya."}
      onCancel={() => setAsking(null)} onConfirm={() => void send("umumkan")} />
    <ConfirmDialog open={asking === "tarik"} title="Tarik kembali rekap ini?" confirmLabel="Tarik kembali" cancelLabel="Tidak jadi"
      body="Rekapnya hilang dari HP dan layar TV sampai diumumkan lagi. Notifikasi yang sudah terkirim tidak bisa ditarik."
      onCancel={() => setAsking(null)} onConfirm={() => void send("tarik")} />
  </>;
}
