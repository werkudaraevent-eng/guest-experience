"use client";

import { useState } from "react";
import { Armchair } from "lucide-react";
import { awardFloorPlan, type AwardPlanView } from "@/lib/main-wam/award-seating";
import { useT } from "@/components/main-wam/i18n";
import { Button, cx, Sheet } from "@/components/main-wam/ui";
import css from "./meja-award.module.css";

/**
 * Mejamu (Detail sesi of Award Night, 24 Dec 2026): the guest's table and seat, and "Lihat denah meja" for the floor
 * plan. Navigator WAM and sessions without a plan get nothing (the server sends no plan).
 */
export function AwardSeatBox({ plan }: { plan: AwardPlanView }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return <section className={css.box} aria-labelledby="award-seat-title">
    <h3 id="award-seat-title" className={css.head}><Armchair aria-hidden />{t("mejaAward.title")}</h3>
    {plan.mine
      ? <>
        <p className={css.seatLine}>{t("mejaAward.mySeat", { table: plan.mine.table, seat: plan.mine.seat })}{plan.mine.label && ` · ${plan.mine.label}`}</p>
      </>
      : <p className={css.note}>{t("mejaAward.none")}</p>}
    <Button variant="secondary" size="m" icon={<Armchair />} onClick={() => setOpen(true)} className={css.action}>{t("mejaAward.open")}</Button>
    {open && <AwardTableSheet plan={plan} onClose={() => setOpen(false)} />}
  </section>;
}

/**
 * Denah meja, after the venue sketch: the round hall with the stage at the top, the dance floor under it and the
 * entrance at the bottom; every round table the same size with its chairs (taken, empty, the guest's own, their
 * tablemates'), and the first names at the guest's table listed by seat under the plan.
 */
export function AwardTableSheet({ plan, onClose, subtitle }: { plan: AwardPlanView; onClose: () => void; subtitle?: string }) {
  const t = useT();
  const floor = awardFloorPlan(plan.tables.map((table, index) => ({ number: table.number, zone: table.zone, label: table.label, sort: index, seats: table.taken })));
  const byNumber = new Map(plan.tables.map(table => [table.number, table]));
  const label = plan.mine
    ? t("mejaAward.planLabel", { n: plan.tables.length, table: plan.mine.table })
    : t("mejaAward.planLabelNone", { n: plan.tables.length });
  return <Sheet open onClose={onClose} title={t("mejaAward.sheet")} subtitle={subtitle}>
    <div className={css.stack}>
      <div className={css.mine}>
        {plan.mine
          ? <>
            <p className={css.seatLine}>{t("mejaAward.mySeat", { table: plan.mine.table, seat: plan.mine.seat })}{plan.mine.label && ` · ${plan.mine.label}`}</p>
          </>
          : <p className={css.note}>{t("mejaAward.none")}</p>}
      </div>

      <ul className={css.legend} aria-label={t("mejaAward.legend")}>
        <li className={css.legendItem}><span className={cx(css.swatch, css.me)} aria-hidden />{t("mejaAward.you")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.mate)} aria-hidden />{t("mejaAward.title")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.taken)} aria-hidden />{t("mejaAward.taken")}</li>
        <li className={css.legendItem}><span className={cx(css.swatch, css.empty)} aria-hidden />{t("mejaAward.empty")}</li>
      </ul>

      <svg className={css.plan} viewBox={`0 0 ${floor.width} ${floor.height}`} role="img" aria-label={label}>
        <circle className={css.hall} cx={floor.hall.cx} cy={floor.hall.cy} r={floor.hall.r} />
        <path className={css.wall} d={floor.hall.wall} />
        <path className={css.stage} d={floor.stage.path} />
        <text className={css.stageText} x={floor.stage.labelX} y={floor.stage.labelY}>{t("mejaAward.stage")}</text>
        <rect className={css.dance} x={floor.dance.x} y={floor.dance.y} width={floor.dance.width} height={floor.dance.height} rx={8} />
        <text className={css.danceText} x={floor.dance.x + floor.dance.width / 2} y={floor.dance.y + floor.dance.height / 2}>{t("mejaAward.dance")}</text>
        <text className={css.entranceText} x={floor.entrance.x} y={floor.entrance.y}>{t("mejaAward.entrance")}</text>
        {floor.tables.map(table => {
          const info = byNumber.get(table.number);
          const mine = !!info?.mine;
          return <g key={table.number} data-table={table.number}>
            {table.chairs.map(chair => {
              const taken = info?.taken.includes(chair.seat) ?? false;
              const me = mine && plan.mine?.seat === chair.seat;
              return <circle key={chair.seat} className={cx(css.chair, me ? css.me : mine && taken ? css.mate : taken ? css.taken : css.empty)}
                cx={chair.x} cy={chair.y} r={floor.chairR} data-seat={chair.seat} data-state={me ? "me" : taken ? "taken" : "empty"} />;
            })}
            <circle className={cx(css.table, mine && css.myTable)} cx={table.x} cy={table.y} r={floor.tableR} />
            <text className={css.tableText} x={table.x} y={table.label ? table.y - 9 : table.y}>{table.number}</text>
            {table.label && <text className={cx(css.tableName, mine && css.myName)} x={table.x} y={table.y + 11}>{table.label}</text>}
          </g>;
        })}
      </svg>
      <p className={css.hint}>{t("mejaAward.seatHint")}</p>

      {plan.mine && <section className={css.mates} aria-labelledby="award-mates-title">
        <h3 id="award-mates-title" className={css.matesTitle}>{t("mejaAward.mates")}</h3>
        {plan.mates.some(mate => !mate.me)
          ? <ul className={css.matesList}>
            {plan.mates.map(mate => <li key={mate.seat} className={css.matesItem}>
              <span className={mate.me ? css.matesMe : undefined}>{mate.me ? t("mejaAward.you") : mate.name || t("mejaAward.taken")}</span>
              <span className={css.matesSeat}>{t("mejaAward.seat", { seat: mate.seat })}</span>
            </li>)}
          </ul>
          : <p className={css.note}>{t("mejaAward.alone")}</p>}
      </section>}
    </div>
  </Sheet>;
}
