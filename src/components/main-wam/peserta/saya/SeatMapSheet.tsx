"use client";

import { useState } from "react";
import { openingCoach, type SeatCell, type SeatMap } from "@/lib/main-wam/peserta/seat-map";
import { useT } from "@/components/main-wam/i18n";
import { ChipRow, cx, FilterChip, Segmented, Sheet, SrOnly } from "@/components/main-wam/ui";
import css from "./seat-map.module.css";

/**
 * Detail kursi (Perjalanan, 23 Dec 2026): the seat map of one train, opened from its ticket. One coach
 * at a time (a switcher when there are more, opening on the viewer's own), columns A B | lorong | C D
 * with the row number in the aisle, every seat a cell with its code and the name. The viewer's seat
 * ("Kamu") and their seatmate stand out; tapping a seat shows the name and department, nothing more.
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
            <p className={css.mineMate}>{map.mate ? t("peserta.travel.seatmate", { name: map.mate.name || t("peserta.travel.takenSeat") }) : t("peserta.travel.noSeatmate")}</p>
          </>
          : <p className={css.mineMate}>{t("peserta.travel.noMySeat")}</p>}
      </div>

      {map.coaches.length > 1 && (map.coaches.length <= 4
        ? <Segmented label={t("peserta.travel.coaches")} value={coach} onChange={choose}
          options={map.coaches.map(item => ({ value: item.coach, label: item.coach }))} />
        : <ChipRow scroll label={t("peserta.travel.coaches")}>
          {map.coaches.map(item => <FilterChip key={item.coach} selected={item.coach === coach} onClick={() => choose(item.coach)}>{item.coach}</FilterChip>)}
        </ChipRow>)}

      <ul className={css.legend} aria-label={t("peserta.travel.legend")}>
        <li className={css.legendItem}><span className={cx(css.swatch, css.me)} aria-hidden />{t("peserta.travel.you")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.mate)} aria-hidden />{t("peserta.travel.mate")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.empty)} aria-hidden />{t("peserta.travel.emptySeat")}</li>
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
              const seat = <td key={cell.code} className={css.cell}>
                {cell.person
                  ? <button type="button" className={cx(css.seat, cell.me && css.me, cell.mate && css.mate)} aria-pressed={picked === cell.code}
                    aria-label={labelOf(cell)} onClick={() => setPicked(value => (value === cell.code ? null : cell.code))}>
                    <span className={css.code} aria-hidden>{cell.code}</span>
                    <span className={css.name} aria-hidden>{nameOf(cell)}</span>
                  </button>
                  : <span className={cx(css.seat, css.empty)}>
                    <span className={css.code}>{cell.code}</span>
                    <SrOnly>, {t("peserta.travel.emptySeat")}</SrOnly>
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
