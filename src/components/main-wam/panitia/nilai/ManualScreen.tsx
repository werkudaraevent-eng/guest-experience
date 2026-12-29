"use client";

import { useState } from "react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, ConfirmDialog, GroupBadge, Pill, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { MANUAL_MAX, type ManualBoard, type ManualItem, type ManualKey } from "@/lib/main-wam/nilai";
import { mainWamApi } from "@/lib/routes";
import { useServerState } from "../api";
import css from "./nilai.module.css";

const number = (value: number) => value.toLocaleString("id-ID");
/** What counts while nothing is typed, and what the typed points replace. */
const COUNTED: Record<ManualKey, { now: string; replaced: string }> = {
  olympics: { now: "Dihitung otomatis dari juara tiap cabang.", replaced: "Juara tiap cabang tidak dihitung." },
  workshop: { now: "Dihitung dari penilaian juri di HP.", replaced: "Penilaian juri di HP tidak dihitung." },
};

/**
 * Nilai manual (owner, 29 Dec 2026): Klasemen points typed per kelompok when the count of the app is not used. Typed
 * points always stand in for that count and never add to it, so nothing is counted twice; taking them away goes back to it.
 */
export function ManualScreen({ initial }: { initial: ManualBoard }) {
  const [board, setBoard] = useServerState(initial);
  const [editing, setEditing] = useState<ManualKey | null>(null);
  const [open, setOpen] = useState(false);
  const { groups, items, locked } = board;
  if (!groups.length) return <ScreenContent><Banner tone="info" title="Kelompok belum disiapkan">Setelah Admin mengisi kelompok, nilai bisa diisi di sini.</Banner></ScreenContent>;

  return <>
    <ScreenContent>
      {locked && <Banner tone="warning" title="Skor sudah dikunci">Buka kuncinya di Admin untuk mengubah nilai.</Banner>}
      <p className={css.note}>Isi hanya kalau hitungan otomatis tidak dipakai. Nilai manual menggantikannya di Klasemen, jadi poin tidak terhitung dua kali.</p>
      {items.map(({ key, title, values }) => {
        const filled = Object.keys(values).length > 0;
        return <Card key={key} as="section" aria-label={title} className={css.card}>
          <h2 className={css.name}>{title}</h2>
          {filled ? <>
            <p className={css.note}><Pill tone="warning">Memakai nilai manual</Pill></p>
            <ul className={css.rows}>
              {groups.map(group => <li key={group.id} className={css.row}><GroupBadge number={group.number} size="s" /><span>{group.name}</span><span className={css.value}>{number(values[group.id] ?? 0)}</span></li>)}
            </ul>
            <p className={css.note}>{COUNTED[key].replaced}</p>
          </> : <p className={css.note}>{COUNTED[key].now}</p>}
          {!locked && <Button block size="m" variant="secondary" aria-label={`${filled ? "Ubah" : "Isi"} nilai ${title}`} onClick={() => { setEditing(key); setOpen(true); }}>{filled ? "Ubah nilai" : "Isi nilai manual"}</Button>}
        </Card>;
      })}
    </ScreenContent>
    <ManualSheet key={`${editing}-${open}`} open={open} item={items.find(item => item.key === editing)} groups={groups} onClose={() => setOpen(false)} onSaved={data => { setBoard(data); setOpen(false); }} />
  </>;
}

function ManualSheet({ open, item, groups, onClose, onSaved }: { open: boolean; item: ManualItem | undefined; groups: ManualBoard["groups"]; onClose: () => void; onSaved: (board: ManualBoard) => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(item?.values ?? {}).map(([id, value]) => [id, String(value)])));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const filled = !!item && Object.keys(item.values).length > 0;
  const problem = (id: string) => (!draft[id] ? "Isi nilai, atau 0." : Number(draft[id]) > MANUAL_MAX ? `Paling banyak ${number(MANUAL_MAX)}.` : undefined);

  async function send(what: "save" | "remove") {
    if (busy || !item) return;
    if (what === "save" && groups.some(group => problem(group.id))) { setTried(true); return; }
    setBusy(what);
    setError("");
    try {
      const values = what === "remove" ? {} : Object.fromEntries(groups.map(group => [group.id, Number(draft[group.id])]));
      const { data } = await mwRequest<ManualBoard>(mainWamApi.manualPoints, { method: "PUT", json: { key: item.key, values } });
      onSaved(data);
      toast.show({ text: what === "remove" ? "Nilai manual dihapus" : `Nilai ${item.title} disimpan`, tone: "success" });
    } catch (failure) { setError(failText(failure)); setBusy(null); setAsking(false); }
  }

  return <>
    <Sheet open={open} onClose={onClose} locked={!!busy} title={item?.title ?? ""} subtitle={`Poin Klasemen tiap kelompok, 0 sampai ${number(MANUAL_MAX)}`}
      footer={<Button block loading={busy === "save"} loadingLabel="Menyimpan" onClick={() => send("save")}>Simpan nilai</Button>}>
      <div className={css.form}>
        <div className={css.two}>
          {groups.map(group => <TextField key={group.id} label={group.name} inputMode="numeric" autoComplete="off" placeholder="0" value={draft[group.id] ?? ""} error={tried ? problem(group.id) : undefined}
            onChange={event => setDraft({ ...draft, [group.id]: event.target.value.replace(/\D/g, "").slice(0, 5) })} />)}
        </div>
        {item && <p className={css.note}>{COUNTED[item.key].replaced}</p>}
        {error && <p className={css.error} role="alert">{error}</p>}
        {filled && <Button variant="danger-text" disabled={!!busy} onClick={() => setAsking(true)}>Hapus nilai manual</Button>}
      </div>
    </Sheet>
    <ConfirmDialog open={asking} tone="danger" busy={busy === "remove"} busyLabel="Menghapus" title={`Hapus nilai manual ${item?.title ?? ""}?`} body={`Klasemen kembali seperti semula. ${item ? COUNTED[item.key].now : ""}`} confirmLabel="Hapus nilai"
      onCancel={() => setAsking(false)} onConfirm={() => void send("remove")} />
  </>;
}
