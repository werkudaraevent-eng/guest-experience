"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock, MapPin, RotateCcw } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, GroupBadge, Pill, Sheet, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest, MwRequestError } from "@/components/main-wam/peserta/request";
import { acceptPhotos } from "@/lib/pra-wam/photo";
import { directionsUrl } from "@/lib/main-wam/peta/link";
import { BINGO_SCHEDULE, bingoSubmitBlock, countBingoLines, type BingoBoard, type BingoBoardCell } from "@/lib/main-wam/bingo";
import { mainWamApi } from "@/lib/routes";
import { prepareBingoPhoto, sendBingoPhoto } from "./fotoBingo";
import { LiveLink } from "../../layar/LiveLink";
import css from "../game.module.css";

/** Night Bingo (FigCraft halaman 22): papan 4x4, 16 misi foto, tanpa peringkat antar kelompok. */
export function BingoScreen({ initial }: { initial: BingoBoard }) {
  const [board, setBoard] = useState<BingoBoard>(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const cells = board.cells;
  const openCell = cells.find(c => c.id === openId) ?? null;
  const demo = board.mode === "demo";
  const sahCells = cells.filter(c => c.status === "sah");
  const lines = countBingoLines(cells);
  const basePoints = sahCells.reduce((s, c) => s + c.points, 0);
  const totalPoints = basePoints + lines * 300 + (sahCells.length === 16 ? 500 : 0);

  // Back on the screen: the panitia may have reviewed meanwhile.
  useEffect(() => {
    if (board.mode !== "nyata" || !board.group) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<BingoBoard>(mainWamApi.bingo).then(({ data }) => setBoard(data)).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [board.mode, board.group]);

  const putCell = (next: BingoBoardCell) => setBoard(prev => ({ ...prev, cells: prev.cells.map(c => (c.id === next.id ? next : c)) }));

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
    setBusy("Menyiapkan foto");
    try {
      const blob = await prepareBingoPhoto(file);
      setBusy("Mengirim 0%");
      const sent = await sendBingoPhoto(cellId, blob, share => setBusy(share < 1 ? `Mengirim ${Math.round(share * 100)}%` : "Memeriksa foto"));
      putCell(sent.cell);
      setOpenId(null);
      toast.show({ text: sent.message || "Foto dikirim untuk diperiksa panitia", tone: sent.status === "ulangi" ? "info" : "success" });
    } catch (error) {
      toast.show({ text: error instanceof MwRequestError || !(error instanceof Error) || !error.message ? failText(error) : error.message, tone: "error" });
      if (error instanceof MwRequestError && error.status === 409) mwRequest<BingoBoard>(mainWamApi.bingo).then(({ data }) => setBoard(data)).catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  const groupLabel = board.group ? `Kelompok ${board.group.number} ${board.group.name}` : null;
  const notice = demo ? { tone: "warning" as const, text: "Mode demo · data contoh, foto tidak dikirim." }
    : board.mode === "menunggu" ? { tone: "warning" as const, text: "Night Bingo menunggu pembaruan sistem. Hubungi tim CoE." }
      : board.mode === "kosong" ? { tone: "info" as const, text: "Papan Bingo belum disiapkan panitia." }
        : !board.group ? { tone: "info" as const, text: "Kamu belum masuk kelompok. Papan ini hanya untuk dilihat." }
          : !board.canSubmit ? { tone: "warning" as const, text: "Penyimpanan foto belum disiapkan. Hubungi admin WAM." }
            : null;
  const openBlock = openCell ? bingoSubmitBlock(openCell, openCell.maxAttempts ?? board.maxRetries) : null;
  const mayShoot = !!openCell && (openCell.status === "kosong" || openCell.status === "ulangi") && openBlock === null && (demo || board.canSubmit);

  return (
    <ScreenContent>
      <LiveLink game="night-bingo" />
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {board.group && groupLabel && <GroupBadge number={board.group.number} size="s" label={groupLabel} />}
              <div>
                <p className={css.kicker}>MALAM HARI 2 · RAB 6 JAN · BNS · 19.30 sampai 21.00</p>
                <h2 className={css.heading}>Night Bingo</h2>
              </div>
            </div>
            <Pill tone="primary">{totalPoints.toLocaleString("id-ID")} poin</Pill>
          </div>
          <p className={css.body}>{sahCells.length} / 16 kotak sah · {lines} garis lurus (+300 per garis). Peringkat disembunyikan sampai Award Night.</p>
          <Button size="m" variant="secondary" icon={<MapPin />} href={directionsUrl({ lat: BINGO_SCHEDULE.lat, lng: BINGO_SCHEDULE.lng }, "driving")} external>
            Arah ke BNS (Google Maps)
          </Button>
          {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}
        </section>

        <div className={css.bingoGrid} role="grid" aria-label="Papan Night Bingo 4 kali 4">
          {cells.map(cell => (
            <button
              key={cell.id}
              type="button"
              className={`${css.bingoCell} ${cell.status === "sah" ? css.bingoSah : cell.status === "ditinjau" ? css.bingoDitinjau : cell.status === "ulangi" ? css.bingoUlangi : ""}`}
              onClick={() => setOpenId(cell.id)}
            >
              <span className={css.bingoCat}>{cell.category}</span>
              <span className={css.bingoTitle}>{cell.title}</span>
              <span className={css.bingoPts}>
                {cell.status === "sah" ? "Sah" : cell.status === "ditinjau" ? "Ditinjau" : cell.status === "ulangi" ? "Ulangi" : `+${cell.points}`}
              </span>
            </button>
          ))}
        </div>

        <Sheet
          open={!!openCell}
          onClose={() => setOpenId(null)}
          locked={!!busy}
          title={openCell?.title ?? "Misi Bingo"}
          subtitle={openCell ? `${openCell.category} · +${openCell.points} poin` : undefined}
        >
          {openCell && (
            <div className={css.stack}>
              {openCell.description && <p className={css.body}>{openCell.description}</p>}
              {openCell.status === "sah" && <Banner tone="success" icon={<CheckCircle2 />}>Kotak ini sudah sah dan dihitung ke skor kelompok.</Banner>}
              {openCell.status === "ditinjau" && <Banner tone="warning" icon={<Clock />}>Bukti foto sedang diperiksa oleh panitia.</Banner>}
              {openCell.status === "ulangi" && (
                <Banner tone="error" icon={<RotateCcw />}>
                  {openCell.note ?? "Silakan kirim ulang foto."} Percobaan {openCell.attempts ?? 1} dari {openCell.maxAttempts ?? board.maxRetries}.
                  {openBlock === "habis" ? " Batas percobaan habis. Hubungi panitia." : ""}
                </Banner>
              )}
              {mayShoot && (
                <Button block icon={<Camera />} loading={!!busy} loadingLabel={busy ?? undefined} onClick={() => submitProof(openCell.id)}>
                  {openCell.status === "ulangi" ? "Kirim ulang foto" : "Ambil foto bukti"}
                </Button>
              )}
              {!demo && <input ref={input} type="file" accept={acceptPhotos} capture="environment" hidden tabIndex={-1} aria-hidden onChange={event => void onFile(event.target.files?.[0])} />}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
