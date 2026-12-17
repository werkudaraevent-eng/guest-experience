"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, Ruler } from "lucide-react";
import { SHIRT_CHART, nearestShirtSize, shirtShape, shirtSizeOf, type ShirtSize } from "@/lib/shirt-size";
import styles from "./shirt-size.module.css";

type Phase = "idle" | "saving" | "error";

/**
 * Pilih ukuran kaos (17 Des 2026). The vendor's chart turned into the picker itself: a shirt drawn
 * from the numbers of the chosen size, and the chart as seven rows to tap. Under it, a way to find the
 * size from a shirt the person already likes, so nobody has to guess from numbers. Where the choice is
 * kept is the caller's: `onSave` resolves when it is stored, and rejects when it is not. With
 * `lockedNote` (the window is closed) the chart only shows the size already chosen: nothing can be
 * changed, and the note says why.
 */
export function ShirtSizePicker({ initial = null, onSave, lockedNote = null }: { initial?: string | null; onSave: (size: string) => Promise<void>; lockedNote?: string | null }) {
  const [chosen, setChosen] = useState<string | null>(shirtSizeOf(initial)?.size ?? null);
  const [saved, setSaved] = useState<string | null>(shirtSizeOf(initial)?.size ?? null);
  const [phase, setPhase] = useState<Phase>("idle");
  const row = shirtSizeOf(chosen);
  const isSaved = chosen !== null && chosen === saved;

  const choose = (size: string) => { setChosen(size); setPhase("idle"); };
  const save = async () => {
    if (!chosen || phase === "saving") return;
    setPhase("saving");
    try { await onSave(chosen); setSaved(chosen); setPhase("idle"); } catch { setPhase("error"); }
  };

  return <section className={styles.screen} aria-labelledby="shirt-title">
    <header className={styles.head}>
      <small>Ukuran kaos</small>
      <h1 id="shirt-title">{lockedNote ? "Ukuran kaosmu" : "Kaosmu ukuran apa?"}</h1>
      <p>{lockedNote ? "" : "Pilih satu. "}Angkanya ukuran kaos yang dihamparkan, dalam sentimeter.</p>
    </header>

    <Figure row={row} />

    <fieldset className={styles.chart}>
      <legend className={styles.visually}>Ukuran kaos</legend>
      <div className={styles.columns} aria-hidden="true"><span>Ukuran</span><span>Panjang</span><span>Lebar</span><span>Lengan</span></div>
      {SHIRT_CHART.map(item => <Row key={item.size} item={item} checked={chosen === item.size} onChoose={choose} locked={!!lockedNote} />)}
    </fieldset>

    {lockedNote ? <p className={styles.lockedNote} role="status">{lockedNote}</p> : <>
    <Finder onPick={choose} />

    <div className={styles.save}>
      <button type="button" className={styles.saveButton} onClick={save} disabled={!chosen || phase === "saving" || isSaved} aria-describedby="shirt-status">
        {phase === "saving" ? "Menyimpan…" : isSaved ? <><Check aria-hidden /> Tersimpan</> : chosen ? `Simpan ukuran ${chosen}` : "Pilih ukuran dulu"}
      </button>
      <p id="shirt-status" className={`${styles.status} ${phase === "error" ? styles.statusError : ""}`} role="status" aria-live="polite">
        {isSaved && row ? `Ukuranmu ${row.size}. Ketuk ukuran lain kalau mau mengubahnya.` : null}
        {phase === "error" ? "Belum tersimpan. Cek koneksimu, lalu simpan lagi." : null}
      </p>
    </div>
    </>}
  </section>;
}

function Figure({ row }: { row: ShirtSize | null }) {
  const shape = shirtShape(row);
  const labelWidth = (text: string) => text.length * 2.9 + 5;
  return <figure className={`${styles.figure} ${row ? "" : styles.figureEmpty}`}>
    <svg viewBox={shape.viewBox} role="img" aria-label={row ? `Kaos ${row.size}: panjang ${row.panjang}, lebar ${row.lebar}, lengan ${row.lengan} sentimeter` : "Kaos contoh, belum ada ukuran yang dipilih"}>
      <path className={styles.shirt} d={shape.outline} />
      {shape.dimensions.map(dim => <g key={dim.key}>
        <path className={styles.dim} d={dim.line} />
        <rect className={styles.pill} x={dim.labelX - labelWidth(dim.label) / 2} y={dim.labelY - 4.2} width={labelWidth(dim.label)} height={8.4} rx={4.2} />
        <text className={styles.pillText} x={dim.labelX} y={dim.labelY} textAnchor="middle" dominantBaseline="central">{dim.label}</text>
      </g>)}
    </svg>
    <figcaption className={styles.caption}>{row ? <>Ukuran <strong>{row.size}</strong></> : "Pilih ukuran di bawah"}</figcaption>
  </figure>;
}

function Row({ item, checked, onChoose, locked }: { item: ShirtSize; checked: boolean; onChoose: (size: string) => void; locked: boolean }) {
  return <label className={`${styles.row} ${checked ? styles.rowOn : ""} ${locked ? styles.rowLocked : ""}`}>
    <input className={styles.radio} type="radio" name="shirt-size" value={item.size} checked={checked} disabled={locked} onChange={() => onChoose(item.size)}
      aria-label={`${item.size}: panjang ${item.panjang}, lebar ${item.lebar}, lengan ${item.lengan} sentimeter`} />
    <span className={styles.size} aria-hidden="true">{checked ? <Check /> : null}{item.size}</span>
    <span className={styles.num} aria-hidden="true">{item.panjang}</span>
    <span className={styles.num} aria-hidden="true">{item.lebar}</span>
    <span className={styles.num} aria-hidden="true">{item.lengan}</span>
  </label>;
}

/** "Tidak yakin?": the width (and the length) of a shirt that fits, and the size closest to it. */
function Finder({ onPick }: { onPick: (size: string) => void }) {
  const id = useId();
  const [lebar, setLebar] = useState("");
  const [panjang, setPanjang] = useState("");
  const number = (text: string) => (text.trim() === "" ? null : Number(text.replace(",", ".")));
  const width = number(lebar);
  const length = number(panjang);
  const found = width == null ? null : nearestShirtSize({ lebar: width, panjang: length });
  const bad = (width != null && !found) || (length != null && (!Number.isFinite(length) || length < 30 || length > 90));

  return <details className={styles.finder}>
    <summary><Ruler aria-hidden /><span>Tidak yakin? Cocokkan dengan kaos yang pas di badanmu</span><ChevronDown className={styles.chevron} aria-hidden /></summary>
    <div className={styles.finderBody}>
      <p>Hamparkan kaos itu di lantai. Ukur lebarnya dari ketiak ke ketiak, dan panjangnya dari bahu sampai ujung bawah.</p>
      <div className={styles.fields}>
        <div><label htmlFor={`${id}-lebar`}>Lebar kaosmu (cm)</label><input id={`${id}-lebar`} inputMode="decimal" autoComplete="off" value={lebar} onChange={event => setLebar(event.target.value)} placeholder="Contoh: 53" /></div>
        <div><label htmlFor={`${id}-panjang`}>Panjang (cm)</label><input id={`${id}-panjang`} inputMode="decimal" autoComplete="off" value={panjang} onChange={event => setPanjang(event.target.value)} placeholder="Boleh kosong" /></div>
      </div>
      <div className={styles.answer} role="status" aria-live="polite">
        {bad ? <p className={styles.problem}>Isi angka antara 30 dan 90 cm.</p> : null}
        {found && !bad ? <>
          <p>Paling dekat: <strong>{found.size.size}</strong>. Lebar {found.size.size} {found.size.lebar} cm{found.gapLebar ? `, selisih ${found.gapLebar} cm dari kaosmu` : ", sama dengan kaosmu"}.</p>
          <button type="button" className={styles.pick} onClick={() => onPick(found.size.size)}>Pilih {found.size.size}</button>
        </> : null}
      </div>
    </div>
  </details>;
}
