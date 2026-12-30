"use client";

import { useId, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { Button, cx, GroupBadge } from "@/components/main-wam/ui";
import { useModal } from "@/components/main-wam/ui/useModal";
import { BINGO_FULL_POINTS, BINGO_LINE_POINTS, bingoLines, bingoSize, bingoSquare, type BingoBoard, type BingoBoardCell, type BingoLine, type BingoNews } from "@/lib/main-wam/bingo";
import css from "./bingo-moment.module.css";

const listOf = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} dan ${names[names.length - 1]}`);

/** "Baris 1 jadi garis lurus pertama kelompokmu." */
export function bingoSentence(news: BingoNews, linesNow: number, squares: number): string {
  if (news.full) return `Semua ${squares} kotak sah. Panitia sudah diberi tahu.`;
  const names = listOf([...new Set(news.lines.map(line => line.name))]);
  if (news.lines.length > 1) return `${news.lines.length} garis lurus jadi: ${names}.`;
  return linesNow === 1 ? `${names} jadi garis lurus pertama kelompokmu.` : `${names} jadi garis lurus ke-${linesNow} kelompokmu.`;
}

/** From the middle of a line's first square to the middle of its last, one unit a square. */
function Chain({ line }: { line: BingoLine }) {
  const [first, last] = [line.squares[0], line.squares[line.squares.length - 1]];
  return <line x1={first[1] + 0.5} y1={first[0] + 0.5} x2={last[1] + 0.5} y2={last[0] + 0.5} pathLength={1} />;
}

/**
 * The moment a line is finished, or the whole board: the kelompok's own board, its new line lighting up square by
 * square, and what it brings. Opens once per member (useBingoSeen); Kembali ke papan, Esc or Back closes it.
 */
export function BingoMoment({ news, cells, group, total, onClose }: {
  news: BingoNews | null;
  cells: BingoBoardCell[];
  group: BingoBoard["group"];
  total: number;
  onClose: () => void;
}) {
  const id = useId();
  const { dialogRef, titleRef, onKeyDown, onCancel } = useModal({ open: !!news, onClose });
  const old = news ? new Set(bingoLines(cells).filter(line => !news.lines.includes(line)).flatMap(line => line.squares.map(([row, col]) => bingoSquare(row, col)))) : null;
  // When each square of the news lights up: along its line, or corner to corner for the full board.
  const turn = new Map<string, number>();
  if (news?.full) for (const cell of cells) turn.set(bingoSquare(cell.row, cell.col), cell.row + cell.col);
  else news?.lines.forEach((line, nth) => line.squares.forEach(([row, col], step) => { const key = bingoSquare(row, col); if (!turn.has(key)) turn.set(key, nth * 2 + step); }));
  const size = bingoSize(cells);
  const lineBonus = (news?.lines.length ?? 0) * BINGO_LINE_POINTS;

  return (
    <dialog ref={dialogRef} className={css.moment} aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} onKeyDown={onKeyDown} onCancel={onCancel}>
      {news && <div className={css.inner} key={`${news.full}:${news.lines.map(line => line.id).join()}`}>
        {group && <p className={css.group}><GroupBadge number={group.number} size="s" />Kelompok {group.name}</p>}
        <h2 ref={titleRef} tabIndex={-1} id={`${id}-title`} className={cx(css.word, news.full && css.wordFull)}>{news.full ? "Misi selesai" : "Bingo"}</h2>
        <div className={css.board} style={{ "--size": size } as CSSProperties} aria-hidden>
          <svg viewBox={`0 0 ${size} ${size}`} className={css.chains}>{!news.full && news.lines.map(line => <Chain key={line.id} line={line} />)}</svg>
          {cells.map(cell => {
            const key = bingoSquare(cell.row, cell.col), at = turn.get(key);
            return (
              <span key={cell.id} className={cx(css.square, cell.status === "sah" && css.sah, old?.has(key) && css.old, at !== undefined && css.lit)}
                style={{ gridArea: `${cell.row + 1} / ${cell.col + 1}`, "--turn": at } as CSSProperties}>
                {at !== undefined ? <b>{cell.title}</b> : cell.status === "sah" && <Check />}
              </span>
            );
          })}
        </div>
        <p id={`${id}-text`} className={css.text}>{bingoSentence(news, bingoLines(cells).length, cells.length)}</p>
        <dl className={css.points}>
          {lineBonus > 0 && <div><dt>{news.lines.length > 1 ? `${news.lines.length} garis baru` : "Garis baru"}</dt><dd>+{lineBonus.toLocaleString("id-ID")}</dd></div>}
          {news.full && <div><dt>Papan penuh</dt><dd>+{BINGO_FULL_POINTS}</dd></div>}
          <div className={css.total}><dt>Poin tim sekarang</dt><dd>{total.toLocaleString("id-ID")}</dd></div>
        </dl>
        <Button block className={css.action} onClick={onClose}>Kembali ke papan</Button>
      </div>}
    </dialog>
  );
}
