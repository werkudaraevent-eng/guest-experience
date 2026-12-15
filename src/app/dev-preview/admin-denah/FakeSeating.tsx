"use client";

import { useMemo, useRef } from "react";
import { PraWamSeating, type SeatApi, type SeatSessionTab } from "@/components/admin/wam/PraWamSeating";
import { autoSeats, type SeatAssignment, type SeatPlan } from "@/lib/pra-wam/invitation-seating";

/** Dev preview of Admin WAM → Denah duduk: the same page with an in-memory "server" that keeps the rules (one chair per person, one person per chair). */
export function FakeSeating({ plan, tabs, inviteMigration, seatMigration, crumbs }: { plan: SeatPlan; tabs: SeatSessionTab[]; inviteMigration: string; seatMigration: string; crumbs: { label: string; href?: string }[] }) {
  const seats = useRef<SeatAssignment[]>(plan.seats);
  const api = useMemo<SeatApi>(() => {
    const snapshot = (): SeatPlan => ({ ...plan, seats: [...seats.current].sort((a, b) => a.seatNo - b.seatNo) });
    const later = <T,>(value: T) => new Promise<T>(resolve => setTimeout(() => resolve(value), 250));
    return {
      save: (_session, seatNo, employeeId, role) => {
        seats.current = seats.current.filter(item => item.seatNo !== seatNo && item.employeeId !== employeeId);
        if (employeeId) seats.current.push({ seatNo, employeeId, role });
        return later(snapshot());
      },
      auto: () => { seats.current = [...seats.current, ...autoSeats(plan.candidates, seats.current)]; return later(snapshot()); },
      clear: () => { seats.current = []; return later(snapshot()); },
    };
  }, [plan]);
  return <PraWamSeating inviteMigrated inviteMigration={inviteMigration} seatMigration={seatMigration} sessions={tabs} initial={plan} crumbs={crumbs} api={api} />;
}
