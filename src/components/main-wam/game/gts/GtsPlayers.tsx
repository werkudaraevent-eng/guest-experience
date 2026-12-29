"use client";

import { useState } from "react";
import { Button, Segmented } from "@/components/main-wam/ui";
import type { GtsPlayer, GtsPlayState } from "@/lib/main-wam/gts";
import game from "../game.module.css";
import css from "./players.module.css";

const SHORT = 6;
const NOBODY: Record<GtsPlayState, string> = {
  belum: "Semua peserta sudah mulai main.",
  main: "Tidak ada yang berhenti di tengah game.",
  selesai: "Belum ada yang selesai.",
};

/** Who has not played, is playing, and is done, in seat order, so the panitia know which seats to visit. Panitia only. */
export function GtsPlayers({ people, open }: { people: readonly GtsPlayer[]; open: boolean }) {
  const [shown, setShown] = useState<GtsPlayState>("belum");
  const [all, setAll] = useState(false);
  const count = (state: GtsPlayState) => people.filter(item => item.state === state).length;
  const list = people.filter(item => item.state === shown);
  const seats = people.some(item => item.seat !== null);

  return (
    <div className={game.card}>
      <Segmented<GtsPlayState> label="Peserta menurut status main" value={shown} onChange={value => { setShown(value); setAll(false); }} options={[
        { value: "belum", label: `Belum ${count("belum")}` },
        { value: "main", label: `${open ? "Lagi main" : "Belum selesai"} ${count("main")}` },
        { value: "selesai", label: `Selesai ${count("selesai")}` },
      ]} />
      {list.length === 0 ? <p className={game.body}>{shown === "main" && open ? "Tidak ada yang sedang main." : NOBODY[shown]}</p> : (
        <table className={css.table}>
          <thead><tr><th scope="col">Nama</th>{shown === "main" && <th scope="col">Sudah</th>}{seats && <th scope="col">Kursi</th>}</tr></thead>
          <tbody>
            {(all ? list : list.slice(0, SHORT)).map(item => (
              <tr key={item.id}>
                <th scope="row"><span>{item.name}</span><small>{item.group}</small></th>
                {shown === "main" && <td>{item.done} dari {item.of}</td>}
                {seats && <td>{item.seat || "Tidak ada"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!all && list.length > SHORT && <Button block size="m" variant="secondary" onClick={() => setAll(true)}>Lihat semua {list.length} orang</Button>}
    </div>
  );
}
