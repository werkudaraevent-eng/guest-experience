"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { adminRequest } from "@/components/admin/shared/api";
import type { EmployeePlacement } from "@/lib/employees";
import { employeesApi } from "@/lib/routes";
import css from "./employee-editor.module.css";

/**
 * Beside Nonaktif in Ubah karyawan (28 Des 2026): the room, Award Night table, seats and group the
 * person still holds in WAM 2026. Nonaktif does not let them go, and colleagues keep seeing the
 * name there, so each is named with the page that does. Nothing to show when they hold none.
 */
export function PlacementWarning({ employeeId }: { employeeId: string }) {
  const [places, setPlaces] = useState<EmployeePlacement[] | "gagal">([]);
  useEffect(() => {
    const stop = new AbortController();
    adminRequest<EmployeePlacement[]>(employeesApi(`${employeeId}/penempatan`), { signal: stop.signal })
      .then(result => { if (!stop.signal.aborted) setPlaces(result.data ?? []); }, () => { if (!stop.signal.aborted) setPlaces("gagal"); });
    return () => stop.abort();
  }, [employeeId]);
  if (places === "gagal") return <Notice tone="warning">Belum bisa mengecek kamar, meja, kursi, dan kelompok orang ini di WAM 2026. Periksa sendiri di Admin WAM.</Notice>;
  if (!places.length) return null;
  return <Notice tone="warning">
    <p>Orang ini masih tercatat di WAM 2026. Menonaktifkan tidak melepasnya, jadi namanya tetap terlihat di sana. Buka dan lepas satu per satu:</p>
    <ul className={css.places}>{places.map(place => <li key={place.label}><a href={place.href} target="_blank" rel="noopener">{place.label}</a></li>)}</ul>
  </Notice>;
}
