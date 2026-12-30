"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, cx, GroupBadge, Sheet, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest, MwRequestError } from "@/components/main-wam/peserta/request";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import { BINGO_FULL_POINTS, BINGO_LINE_POINTS, bingoFull, bingoLines, bingoMarks, bingoNews, bingoShownHours, bingoSize, bingoSquare, bingoSubmitBlock, bingoTotal, type BingoBoard, type BingoBoardCell, type BingoCellStatus } from "@/lib/main-wam/bingo";
import { dayTime, hhmm } from "@/lib/main-wam/peserta/format";
import { mainWamApi } from "@/lib/routes";
import { prepareBingoPhoto, sendBingoPhoto } from "./fotoBingo";
import { DoseLegend, DoseTag } from "../dose/Dose";
import { SessionTime, useSessionClock } from "../dose/SessionTime";
import { PlacePhoto } from "../dose/PlacePhoto";
import { doseOfCategory, dosesIn } from "@/lib/main-wam/dose";
import { BingoMoment } from "./BingoMoment";
import { useBingoSeen } from "./useBingoSeen";
import { FreePhotos, useFreePhotos } from "../foto-bebas/FreePhotos";
import type { FreeView } from "@/lib/main-wam/foto-bebas";
import mood from "../dose/mood.module.css";
import css from "../game.module.css";

/** While this screen is open: how often it asks for the panitia's decisions, so a finished line shows on every member's phone. */
const BOARD_POLL_MS = 15_000;

const STATUS: Partial<Record<BingoCellStatus, { text: string; icon: typeof Check; css: string }>> = {
  sah: { text: "Sah", icon: Check, css: css.bingoSah },
  ditinjau: { text: "Ditinjau", icon: Clock, css: css.bingoDitinjau },
  ulangi: { text: "Ulangi", icon: RotateCcw, css: css.bingoUlangi },
};

/** BNS Bingo Thriller (FigCraft halaman 22): papan misi foto 4x4 atau 3x3, tanpa peringkat antar kelompok. `free`: foto wahana di luar papan, null sebelum migrasinya. */
export function BingoScreen({ initial, free: initialFree = null }: { initial: BingoBoard; free?: FreeView | null }) {
  const free = useFreePhotos(initialFree);
  const [board, setBoard] = useState<BingoBoard>(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const cells = board.cells;
  const openCell = cells.find(c => c.id === openId) ?? null;
  const demo = board.mode === "demo";
  const sahCells = cells.filter(c => c.status === "sah");
  const lines = bingoLines(cells);
  const inLine = new Set(lines.flatMap(line => line.squares.map(([row, col]) => bingoSquare(row, col))));
  const size = bingoSize(cells);
  // The same total as the Klasemen: the board and the photos outside it.
  const totalPoints = bingoTotal(cells) + (free.view?.points ?? 0);

  // A new line or the full board is celebrated once per phone, after the square's sheet is closed.
  const [seen, markSeen] = useBingoSeen(board.group?.id ?? null);
  const news = seen && !openId && !busy ? bingoNews(cells, seen) : null;
  // A line that is gone (a photo taken back, or Reset hasil uji) is celebrated again when it comes back.
  useEffect(() => {
    const there = bingoMarks(cells), kept = seen?.filter(mark => there.includes(mark));
    if (seen && kept && kept.length < seen.length) markSeen(kept);
  }, [cells, seen, markSeen]);

  // The panitia's decisions: on coming back to the screen and every 15 seconds while it is open. An answer that
  // was asked for before a photo was sent is dropped, or the square would fall back to its old state.
  const sends = useRef(0);
  const refresh = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    const asked = sends.current;
    mwRequest<BingoBoard>(mainWamApi.bingo).then(({ data }) => { if (asked === sends.current) setBoard(data); }).catch(() => undefined);
  }, []);
  const follows = board.mode === "nyata" && !!board.group;
  const full = bingoFull(cells);
  useEffect(() => {
    if (!follows) return;
    document.addEventListener("visibilitychange", refresh);
    const every = full ? undefined : window.setInterval(refresh, BOARD_POLL_MS);
    return () => { document.removeEventListener("visibilitychange", refresh); window.clearInterval(every); };
  }, [follows, full, refresh]);

  const putCell = (next: BingoBoardCell) => setBoard(prev => ({ ...prev, cells: prev.cells.map(c => (c.id === next.id ? { ...next, ...(c.place ? { place: c.place } : {}) } : c)) }));

  function submitProof(id: string) {
    if (demo) {
      setBoard(prev => ({ ...prev, cells: prev.cells.map(c => c.id === id ? { ...c, status: "ditinjau", attempts: (c.attempts ?? 0) + 1 } : c) }));
      setOpenId(null);
      toast.show({ text: "Foto dikirim untuk diperiksa panitia", tone: "success" });
      return;
    }
    input.current?.click();
  }

  async function onFile(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file || !openCell) return;
    const cellId = openCell.id;
    sends.current += 1;
    setBusy("Menyiapkan foto");
    try {
      const blob = await prepareBingoPhoto(file);
      setBusy("Mengirim 0%");
      const sent = await sendBingoPhoto(cellId, blob, share => setBusy(share < 1 ? `Mengirim ${Math.round(share * 100)}%` : "Memeriksa foto"));
      sends.current += 1;
      putCell(sent.cell);
      setOpenId(null);
      toast.show({ text: sent.message || "Foto dikirim untuk diperiksa panitia", tone: sent.status === "ulangi" ? "info" : "success" });
    } catch (error) {
      toast.show({ text: error instanceof MwRequestError || !(error instanceof Error) || !error.message ? failText(error) : error.message, tone: "error" });
      if (error instanceof MwRequestError && error.status === 409) refresh();
    } finally {
      setBusy(null);
    }
  }

  const groupLabel = board.group ? `Kelompok ${board.group.number} ${board.group.name}` : null;
  const notice = demo ? { tone: "warning" as const, text: "Mode demo · data contoh, foto tidak dikirim." }
    : board.mode === "menunggu" ? { tone: "warning" as const, text: "BNS Bingo Thriller menunggu pembaruan sistem. Hubungi tim CoE." }
      : board.mode === "kosong" ? { tone: "info" as const, text: "Papan Bingo belum disiapkan panitia." }
        : !board.group ? { tone: "info" as const, text: "Kamu belum masuk kelompok. Papan ini hanya untuk dilihat." }
          : !board.canSubmit ? { tone: "warning" as const, text: "Penyimpanan foto belum disiapkan. Hubungi admin WAM." }
            : null;
  const clock = useSessionClock(board.hours);
  const gate = board.hours.gate ?? null, shown = bingoShownHours(board.hours);
  const endedAt = hhmm(gate?.at ?? board.hours.endsAt);
  // Before the phone has drawn once the clock is null; the server refuses a late photo either way.
  const closed = !demo && (gate ? gate.state === "tutup" : !board.trial && clock?.phase === "selesai");
  const early = !demo && !gate && !board.trial && clock?.phase === "belum";
  const openBlock = openCell ? bingoSubmitBlock(openCell, openCell.maxAttempts ?? board.maxRetries) : null;
  const mayShoot = !!openCell && (openCell.status === "kosong" || openCell.status === "ulangi") && openBlock === null && !closed && !early && (demo || board.canSubmit);

  return (
    <ScreenContent>
      <div className={css.stack}>
        {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}
        <section className={mood.night} aria-labelledby="bns-nama">
          <h2 id="bns-nama" className={mood.name}>BNS Bingo <span>Thriller</span></h2>
          <div className={css.bingoHead}>
            {board.group && groupLabel && <GroupBadge number={board.group.number} label={groupLabel} />}
            <div>
              {board.group && <p className={mood.lead}><b>Kelompok {board.group.name}</b></p>}
              <p className={css.body}>{dayTime(board.hours.startsAt)} sampai {hhmm(board.hours.endsAt)}</p>
            </div>
          </div>
          {shown && <SessionTime hours={shown} clock={gate ? { phase: "selesai", left: 0 } : clock} />}
          <p className={mood.lead}>{full ? <b>Semua {cells.length} misi selesai. Panitia sudah diberi tahu.</b>
            : early ? `Lihat dulu misinya. Foto bisa dikirim mulai ${dayTime(board.hours.startsAt)}.`
            : closed ? "Game sudah ditutup. Foto yang sudah dikirim tetap diperiksa panitia."
              : `Beranikan diri, kirim fotonya, dan nyalakan papan ini. ${gate ? "Panitia sudah membuka game ini." : `Game tertutup sendiri pukul ${endedAt}.`}`}</p>
          <dl className={css.bingoStats}>
            <div><dt>Poin tim</dt><dd>{totalPoints.toLocaleString("id-ID")}</dd></div>
            <div><dt>Garis</dt><dd>{lines.length}</dd></div>
            <div><dt>Kotak sah</dt><dd>{sahCells.length}/{size * size}</dd></div>
          </dl>
          <div className={css.bingoGrid} data-size={size} role="group" aria-label={`Papan BNS Bingo Thriller ${size} kali ${size}`}>
            {cells.map(cell => {
              const status = STATUS[cell.status];
              const line = inLine.has(bingoSquare(cell.row, cell.col));
              return (
                <button key={cell.id} type="button" className={cx(css.bingoCell, status?.css ?? css.bingoNight, line && css.bingoLine)} onClick={() => setOpenId(cell.id)}>
                  <DoseTag dose={doseOfCategory(cell.category)} className={line ? css.bingoLineTag : undefined} />
                  <span className={css.bingoTitle}>{cell.title}</span>
                  <span className={css.bingoPts}>
                    {status ? <><status.icon aria-hidden />{line ? "Garis" : status.text}</> : `+${cell.points}`}
                  </span>
                </button>
              );
            })}
          </div>
          <p className={css.body}>Pilih misi mana saja. <b>Lebih bagus kalau {size} kotak membentuk satu garis lurus: bonus +{BINGO_LINE_POINTS} tiap garis</b>, papan penuh +{BINGO_FULL_POINTS}.</p>
          <DoseLegend doses={dosesIn(cells.map(cell => doseOfCategory(cell.category).key), true)} />
          {free.view ? <p className={css.body}><b>Main yang lain di BNS juga dapat poin.</b> Daftarnya di bawah papan.</p>
            : <p className={css.body}><b>Kamu juga bebas main yang lain di BNS</b>, tanpa aplikasi. Poin hanya dari {size * size} misi di papan ini.</p>}
        </section>

        {free.view && <FreePhotos {...free} view={free.view} listed={cells.flatMap(cell => [cell.title, cell.place?.name ?? ""])} />}

        <Sheet
          open={!!openCell}
          onClose={() => setOpenId(null)}
          locked={!!busy}
          title={openCell?.title ?? "Misi Bingo"}
          subtitle={openCell ? `${doseOfCategory(openCell.category).name} · +${openCell.points} poin` : undefined}
        >
          {openCell && (
            <div className={css.stack}>
              {openCell.place && <PlacePhoto src={openCell.place.imageUrl} name={openCell.place.name} about={openCell.place.about} named={openCell.place.name !== openCell.title} />}
              {openCell.description && <p className={css.body}>{openCell.description}</p>}
              {openCell.status === "sah" && <Banner tone="success" icon={<CheckCircle2 />}>Kotak ini sudah sah dan dihitung ke skor kelompok.</Banner>}
              {openCell.status === "ditinjau" && <Banner tone="warning" icon={<Clock />}>Bukti foto sedang diperiksa oleh panitia.</Banner>}
              {openCell.status === "ulangi" && (
                <Banner tone="error" icon={<RotateCcw />}>
                  {openCell.note ?? "Silakan kirim ulang foto."} Percobaan {openCell.attempts ?? 1} dari {openCell.maxAttempts ?? board.maxRetries}.
                  {openBlock === "habis" ? " Batas percobaan habis. Hubungi panitia." : ""}
                </Banner>
              )}
              {closed && (openCell.status === "kosong" || openCell.status === "ulangi") && <Banner tone="info">Game sudah ditutup pukul {endedAt}.</Banner>}
              {early && openCell.status === "kosong" && <Banner tone="info">Foto bisa dikirim mulai {dayTime(board.hours.startsAt)}.</Banner>}
              {mayShoot && (
                <Button block icon={<Camera />} loading={!!busy} loadingLabel={busy ?? undefined} onClick={() => submitProof(openCell.id)}>
                  {openCell.status === "ulangi" ? "Kirim ulang foto" : "Ambil foto bukti"}
                </Button>
              )}
              {!demo && <input ref={input} type="file" accept={acceptPhotos} capture="environment" hidden tabIndex={-1} aria-hidden onChange={event => void onFile(event.target.files?.[0])} />}
            </div>
          )}
        </Sheet>
        <BingoMoment news={news} cells={cells} group={board.group} total={totalPoints} onClose={() => markSeen(bingoMarks(cells))} />
      </div>
    </ScreenContent>
  );
}
