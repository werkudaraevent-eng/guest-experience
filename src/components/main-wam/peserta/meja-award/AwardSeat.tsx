"use client";

import { useState } from "react";
import { Armchair } from "lucide-react";
import { awardFloorPlan, PLAN_CHAIR_R, PLAN_TABLE_R, type AwardPlanView } from "@/lib/main-wam/award-seating";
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
        {plan.mine.zone === "depan" && <p className={css.note}>{t("mejaAward.front")}</p>}
      </>
      : <p className={css.note}>{t("mejaAward.none")}</p>}
    <Button variant="secondary" size="m" icon={<Armchair />} onClick={() => setOpen(true)} className={css.action}>{t("mejaAward.open")}</Button>
    {open && <AwardTableSheet plan={plan} onClose={() => setOpen(false)} />}
  </section>;
}

/**
 * Denah meja: the stage at the top, the front tables nearest to it, every round table with its chairs (taken, empty,
 * the guest's own, their tablemates'), and the first names at the guest's table listed by seat under the plan.
 */
export function AwardTableSheet({ plan, onClose, subtitle }: { plan: AwardPlanView; onClose: () => void; subtitle?: string }) {
  const t = useT();
  const floor = awardFloorPlan(plan.tables.map(table => ({ number: table.number, zone: table.zone, label: table.label, seats: table.taken })));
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
            {plan.mine.zone === "depan" && <p className={css.note}>{t("mejaAward.front")}</p>}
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
        {floor.front && <>
          <rect className={css.front} x={0} y={floor.front.y} width={floor.width} height={floor.front.height} />
          <text className={css.frontText} x={6} y={floor.front.y + 12}>{t("mejaAward.frontZone")}</text>
        </>}
        <rect className={css.stage} x={floor.stage.x} y={floor.stage.y} width={floor.stage.width} height={floor.stage.height} rx={6} />
        <text className={css.stageText} x={floor.stage.x + floor.stage.width / 2} y={floor.stage.y + floor.stage.height / 2}>{t("mejaAward.stage")}</text>
        {floor.tables.map(table => {
          const info = byNumber.get(table.number);
          const mine = !!info?.mine;
          return <g key={table.number} data-table={table.number}>
            {table.chairs.map(chair => {
              const taken = info?.taken.includes(chair.seat) ?? false;
              const me = mine && plan.mine?.seat === chair.seat;
              return <circle key={chair.seat} className={cx(css.chair, me ? css.me : mine && taken ? css.mate : taken ? css.taken : css.empty)}
                cx={chair.x} cy={chair.y} r={PLAN_CHAIR_R} data-seat={chair.seat} data-state={me ? "me" : taken ? "taken" : "empty"} />;
            })}
            <circle className={cx(css.table, mine && css.myTable)} cx={table.x} cy={table.y} r={PLAN_TABLE_R} />
            <text className={css.tableText} x={table.x} y={table.y}>{table.number}</text>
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
