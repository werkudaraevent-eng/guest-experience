"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Clock, MapPin, RotateCcw } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, GroupBadge, Pill, Sheet, useToast } from "@/components/main-wam/ui";
import { directionsUrl } from "@/lib/main-wam/peta/link";
import { SAMPLE_BINGO_CELLS, SAMPLE_BINGO_SCHEDULE, type BingoCellSample } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

function countBingoLines(cells: BingoCellSample[]): number {
  const isSah = (r: number, c: number) => cells.some(x => x.row === r && x.col === c && x.status === "sah");
  let lines = 0;
  for (let i = 0; i < 4; i++) {
    if ([0, 1, 2, 3].every(j => isSah(i, j))) lines++;
    if ([0, 1, 2, 3].every(j => isSah(j, i))) lines++;
  }
  if ([0, 1, 2, 3].every(i => isSah(i, i))) lines++;
  if ([0, 1, 2, 3].every(i => isSah(i, 3 - i))) lines++;
  return lines;
}

/** Night Bingo (FigCraft halaman 22): papan 4x4, 16 misi foto, tanpa peringkat antar kelompok. */
export function BingoScreen() {
  const [cells, setCells] = useState<BingoCellSample[]>(SAMPLE_BINGO_CELLS);
  const [openCell, setOpenCell] = useState<BingoCellSample | null>(null);
  const toast = useToast();

  const sahCells = cells.filter(c => c.status === "sah");
  const lines = countBingoLines(cells);
  const basePoints = sahCells.reduce((s, c) => s + c.points, 0);
  const totalPoints = basePoints + lines * 300 + (sahCells.length === 16 ? 500 : 0);

  function submitProof(id: string) {
    setCells(prev => prev.map(c => c.id === id ? { ...c, status: "ditinjau", attempts: (c.attempts ?? 0) + 1 } : c));
    setOpenCell(null);
    toast.show({ text: "Foto dikirim untuk diperiksa panitia", tone: "success" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <GroupBadge number={1} size="s" label="Kelompok 1 Paralayang" />
              <div>
                <p className={css.kicker}>MALAM HARI 2 · RAB 6 JAN · BNS · 19.30 sampai 21.00</p>
                <h2 className={css.heading}>Night Bingo</h2>
              </div>
            </div>
            <Pill tone="primary">{totalPoints.toLocaleString("id-ID")} poin</Pill>
          </div>
          <p className={css.body}>{sahCells.length} / 16 kotak sah · {lines} garis lurus (+300 per garis). Peringkat disembunyikan sampai Award Night.</p>
          <Button size="m" variant="secondary" icon={<MapPin />} href={directionsUrl({ lat: SAMPLE_BINGO_SCHEDULE.lat, lng: SAMPLE_BINGO_SCHEDULE.lng }, "driving")} external>
            Arah ke BNS (Google Maps)
          </Button>
          <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>
        </section>

        <div className={css.bingoGrid} role="grid" aria-label="Papan Night Bingo 4 kali 4">
          {cells.map(cell => (
            <button
              key={cell.id}
              type="button"
              className={`${css.bingoCell} ${cell.status === "sah" ? css.bingoSah : cell.status === "ditinjau" ? css.bingoDitinjau : cell.status === "ulangi" ? css.bingoUlangi : ""}`}
              onClick={() => setOpenCell(cell)}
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
          onClose={() => setOpenCell(null)}
          title={openCell?.title ?? "Misi Bingo"}
          subtitle={openCell ? `${openCell.category} · +${openCell.points} poin` : undefined}
        >
          {openCell && (
            <div className={css.stack}>
              {openCell.status === "sah" && <Banner tone="success" icon={<CheckCircle2 />}>Kotak ini sudah sah dan dihitung ke skor kelompok.</Banner>}
              {openCell.status === "ditinjau" && <Banner tone="warning" icon={<Clock />}>Bukti foto sedang diperiksa oleh panitia.</Banner>}
              {openCell.status === "ulangi" && (
                <Banner tone="error" icon={<RotateCcw />}>
                  {openCell.note ?? "Silakan kirim ulang foto."} Percobaan {openCell.attempts ?? 1} dari {openCell.maxAttempts ?? 5}.
                </Banner>
              )}
              {(openCell.status === "kosong" || openCell.status === "ulangi") && (
                <Button block icon={<Camera />} onClick={() => submitProof(openCell.id)}>
                  {openCell.status === "ulangi" ? "Kirim ulang foto" : "Ambil foto bukti"}
                </Button>
              )}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
