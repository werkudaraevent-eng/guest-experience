"use client";

import { useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import css from "../game/game.module.css";

type Row = { id: string; name: string; group: string; filled: boolean; kg: number };

const INITIAL: Row[] = SAMPLE_GROUPS_V2[0].members.map((m, idx) => ({
  id: m.id,
  name: m.name,
  group: "Paralayang",
  filled: idx < 8,
  kg: idx < 8 ? 124 + idx : 0,
}));

export function KarbonCommitteeScreen() {
  const [rows, setRows] = useState<Row[]>(INITIAL);
  const [editing, setEditing] = useState<Row | null>(null);
  const [bottles, setBottles] = useState("2");
  const [laptop, setLaptop] = useState("6");
  const toast = useToast();

  function save() {
    if (!editing) return;
    const est = 122 + Number(bottles || 0) * 0.1 + Number(laptop || 0) * 0.05;
    setRows(prev => prev.map(r => r.id === editing.id ? { ...r, filled: true, kg: Math.round(est) } : r));
    setEditing(null);
    toast.show({ text: `Data jejak karbon ${editing.name} tersimpan`, tone: "success" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div>
              <p className={css.kicker}>PENDATAAN JEJAK KARBON</p>
              <h2 className={css.heading}>48 dari 60 terisi</h2>
            </div>
            <Pill tone="success">7,8 t CO₂e</Pill>
          </div>
          <Banner tone="warning">Penyimpanan per peserta menunggu migrasi 202612190004.</Banner>
        </section>

        {rows.map(r => (
          <div key={r.id} className={css.card}>
            <div className={css.row}>
              <div>
                <p className={css.body}><b>{r.name}</b></p>
                <p className={css.kicker}>{r.group}</p>
              </div>
              <div className={css.rowWrap}>
                <Pill tone={r.filled ? "success" : "warning"}>{r.filled ? `${r.kg} kg` : "Belum"}</Pill>
                <Button size="m" variant="secondary" onClick={() => setEditing(r)}>{r.filled ? "Ubah" : "Isi"}</Button>
              </div>
            </div>
          </div>
        ))}

        <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing ? `Jejak karbon ${editing.name}` : ""}>
          {editing && (
            <div className={css.stack}>
              <TextField label="Jumlah botol plastik" value={bottles} onChange={e => setBottles(e.target.value)} />
              <TextField label="Jam pakai laptop" value={laptop} onChange={e => setLaptop(e.target.value)} />
              <Button block onClick={save}>Simpan</Button>
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
