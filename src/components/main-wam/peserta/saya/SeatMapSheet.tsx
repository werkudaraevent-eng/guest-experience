"use client";

import { useState } from "react";
import { Ticket } from "lucide-react";
import { openingCoach, type SeatCell, type SeatMap } from "@/lib/main-wam/peserta/seat-map";
import { useT } from "@/components/main-wam/i18n";
import { ChipRow, cx, FilterChip, Segmented, Sheet, SrOnly } from "@/components/main-wam/ui";
import css from "./seat-map.module.css";

/**
 * Detail kursi (Perjalanan, 23 Dec 2026): the seat map of one train, opened from its ticket. One coach
 * at a time (a switcher when there are more, opening on the viewer's own), columns A B | lorong | C D
 * with the row number in the aisle, every seat a cell with its code and the name. Each seat says whose
 * it is (27 Dec 2026, "harus ada indikator milik orang lain dan kosong"): Kamu, Teman sebangku,
 * Rombongan WAM, Kosong, Penumpang lain; a place without a seat stays blank. Tapping one of ours shows
 * the name and department, nothing more.
 * Whose seat was changed after the tickets: a small note under Kursimu with the number on their ticket (2 Jan 2027).
 * Seats whose text cannot be read are listed under the map.
 */
export function SeatMapSheet({ map, subtitle, onClose }: { map: SeatMap; subtitle?: string; onClose: () => void }) {
  const t = useT();
  const [coach, setCoach] = useState(() => openingCoach(map));
  const [picked, setPicked] = useState<string | null>(null);
  const shown = map.coaches.find(item => item.coach === coach) ?? map.coaches[0];
  const choose = (value: string) => { setCoach(value); setPicked(null); };
  const pickedCell = shown?.rows.flat().find(cell => cell.code === picked && cell.person) ?? null;
  const nameOf = (cell: SeatCell) => (cell.me ? t("peserta.travel.you") : cell.person?.name || t("peserta.travel.takenSeat"));
  /** "12C, Nama" (and ", Teman sebangku"): what a screen reader says for a seat. */
  const labelOf = (cell: SeatCell) => [cell.code, nameOf(cell), cell.mate ? t("peserta.travel.mate") : ""].filter(Boolean).join(", ");

  return <Sheet open onClose={onClose} title={t("peserta.travel.seatMap")} subtitle={subtitle}>
    <div className={css.stack}>
      <div className={css.mine}>
        {map.mine
          ? <>
            <p className={css.mineSeat}>{t("peserta.travel.mySeat", { coach: map.mine.coach, seat: map.mine.code })}</p>
            <p className={css.mineMate}>{map.mate ? t("peserta.travel.seatmate", { name: map.mate.name || t("peserta.travel.takenSeat") }) : t(map.single ? "peserta.travel.singleSeat" : "peserta.travel.noSeatmate")}</p>
          </>
          : <p className={css.mineMate}>{t("peserta.travel.noMySeat")}</p>}
        {map.ticket && <p className={css.ticketSeat}>
          <Ticket aria-hidden />
          <span>{t("peserta.travel.ticketSeat", { coach: map.ticket.coach, seat: map.ticket.code })}</span>
        </p>}
      </div>

      {map.coaches.length > 1 && (map.coaches.length <= 4
        ? <Segmented label={t("peserta.travel.coaches")} value={coach} onChange={choose}
          options={map.coaches.map(item => ({ value: item.coach, label: item.coach }))} />
        : <ChipRow scroll label={t("peserta.travel.coaches")}>
          {map.coaches.map(item => <FilterChip key={item.coach} selected={item.coach === coach} onClick={() => choose(item.coach)}>{item.coach}</FilterChip>)}
        </ChipRow>)}

      {shown && <p className={css.oursRows}>
        {t(shown.ours.from === shown.ours.to ? "peserta.travel.oursRow" : "peserta.travel.oursRows", { count: shown.ours.count, from: shown.ours.from, to: shown.ours.to })}
      </p>}

      <ul className={css.legend} aria-label={t("peserta.travel.legend")}>
        <li className={css.legendItem}><span className={cx(css.swatch, css.me)} aria-hidden />{t("peserta.travel.you")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.mate)} aria-hidden />{t("peserta.travel.mate")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.ours)} aria-hidden />{t("peserta.travel.oursSeat")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.empty)} aria-hidden />{t("peserta.travel.emptySeat")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.outside)} aria-hidden />{t("peserta.travel.outsideSeat")}</li>
      </ul>

      {shown && <table className={css.grid}>
        <caption className={css.caption}>{t("peserta.travel.coachName", { name: shown.coach })}</caption>
        <colgroup><col /><col /><col className={css.colAisle} /><col /><col /></colgroup>
        <thead>
          <tr>
            <th scope="col" className={css.head}>A</th>
            <th scope="col" className={css.head}>B</th>
            <th scope="col" className={css.head}><SrOnly>{t("peserta.travel.aisle")}</SrOnly></th>
            <th scope="col" className={css.head}>C</th>
            <th scope="col" className={css.head}>D</th>
          </tr>
        </thead>
        <tbody>
          {shown.rows.map((row, index) => <tr key={index}>
            {row.map((cell, column) => {
              const passing = row.every(item => item.status === "outside" || item.status === "none");
              const seat = <td key={cell.code} className={css.cell}>
                {cell.status === "none" ? null : cell.person
                  ? <button type="button" className={cx(css.seat, cell.me ? css.me : cell.mate ? css.mate : css.ours)} aria-pressed={picked === cell.code}
                    aria-label={labelOf(cell)} onClick={() => setPicked(value => (value === cell.code ? null : cell.code))}>
                    <span className={css.code} aria-hidden>{cell.code}</span>
                    <span className={css.name} aria-hidden>{nameOf(cell)}</span>
                  </button>
                  : <span className={cx(css.seat, cell.status === "empty" ? css.empty : css.outside, passing && css.compact)}>
                    <span className={css.code}>{cell.code}</span>
                    {cell.status === "empty"
                      ? <span className={css.name}><SrOnly>, </SrOnly>{t("peserta.travel.emptySeat")}</span>
                      : <SrOnly>, {t("peserta.travel.outsideSeat")}</SrOnly>}
                  </span>}
              </td>;
              return column === 2
                ? [<th key="aisle" scope="row" className={css.aisle}><SrOnly>{t("peserta.travel.row", { row: index + 1 })}</SrOnly><span aria-hidden>{index + 1}</span></th>, seat]
                : seat;
            })}
          </tr>)}
        </tbody>
      </table>}

      <p className={css.detail} aria-live="polite">
        {pickedCell?.person
          ? <><span className={css.detailName}>{nameOf(pickedCell)}</span>{pickedCell.person.department && ` · ${pickedCell.person.department}`}</>
          : t("peserta.travel.seatHint")}
      </p>

      {map.others.length > 0 && <section className={css.others} aria-label={t("peserta.travel.otherSeats")}>
        <h3 className={css.othersTitle}>{t("peserta.travel.otherSeats")}</h3>
        <ul className={css.othersList}>
          {map.others.map((other, index) => <li key={`${other.seat}-${index}`} className={css.othersItem}>
            <span>{other.me ? t("peserta.travel.you") : other.name || t("peserta.travel.takenSeat")}</span>
            <span className={css.othersSeat}>{other.seat}</span>
          </li>)}
        </ul>
      </section>}
    </div>
  </Sheet>;
}
