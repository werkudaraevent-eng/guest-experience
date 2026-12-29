"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { GameAction, GameAdminData, GameGtsSession } from "@/lib/main-wam/admin/game-data";
import { cluesReady } from "@/lib/main-wam/gts-clue";
import { isHard } from "@/lib/main-wam/gts-soal";
import css from "./game-admin.module.css";

/** The questions of a game besides the ones in its slots; every participant plays a share of them, by seat. */
export function GtsBank({ session, spots, ready, busy, send }: {
  session: GameGtsSession; spots: GameAdminData["spots"]; ready: boolean; busy: boolean; send: (action: GameAction, done: string) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState("");
  const [hard, setHard] = useState(false);
  const byId = new Map(spots.map(spot => [spot.id, spot]));
  const filled = session.levels.filter(level => level.spotId);
  const inGame = new Set([...filled.map(level => level.spotId), ...session.extras.map(item => item.spotId)]);
  // Guess the Person takes colleagues' photos only, Guess the Spot everything else.
  const person = filled.some(level => byId.get(level.spotId!)?.category === "teman");
  const free = spots.filter(spot => spot.active && !inGame.has(spot.id) && (!filled.length || (spot.category === "teman") === person));

  const levels = person ? filled : session.levels;
  const has = (id: string | null) => {
    const spot = id ? byId.get(id) : undefined;
    return Boolean(spot && (spot.category === "teman" ? cluesReady(spot.clues) : spot.imageUrl));
  };
  // Everyone in Guess the Person counts the same: easy to hard is in the clues.
  const count = (want: boolean) => filled.filter(level => (person ? !want : isHard(level.grid) === want) && has(level.spotId)).length + session.extras.filter(item => (person ? !want : item.hard === want) && has(item.spotId) && byId.get(item.spotId)?.active).length;
  const need = (want: boolean) => 2 * levels.filter(level => (person ? !want : isHard(level.grid) === want)).length;
  const kinds = person ? [{ hard: false, text: "orang" }] : [{ hard: false, text: "soal mudah" }, { hard: true, text: "soal sulit" }];
  const short = kinds.filter(kind => count(kind.hard) < need(kind.hard));

  return (
    <div className={css.wrap}>
      <div>
        <h4 className={css.cardTitle}>{person ? "Orang tambahan" : "Soal tambahan"} ({session.extras.length})</h4>
        {!person && <p className={css.cardSub}>Soal mudah dipakai di papan 2×2 dan 3×3, soal sulit mulai 4×4. Tiap peserta mendapat jumlah mudah dan sulit yang sama.</p>}
        <p className={css.cardSub}>
          Siap dimainkan: {kinds.map(kind => `${count(kind.hard)} ${kind.text}`).join(", ")}.
          {short.length > 0 && ` Isi minimal ${short.map(kind => `${need(kind.hard)} ${kind.text}`).join(" dan ")} supaya soal teman sebangku tidak ada yang sama.`}
        </p>
      </div>
      {!ready ? <p className={css.cardSub}>Soal tambahan menunggu pembaruan database. Foto di slot tetap diacak antar peserta.</p> : <>
        {session.extras.length > 0 && (
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead><tr><th>{person ? "Orang" : "Soal"}</th>{!person && <th>Tingkat soal</th>}<th>Aksi</th></tr></thead>
              <tbody>
                {session.extras.map(item => {
                  const spot = byId.get(item.spotId);
                  const name = spot ? spot.name : "Spot tidak ditemukan";
                  return (
                    <tr key={item.spotId}>
                      <td>
                        <span className={css.bold}>{name}</span>
                        {spot && !person && !spot.imageUrl && <div className={css.subText}>Belum punya foto, jadi belum dimainkan.</div>}
                        {spot && !spot.active && <div className={css.subText}>Nonaktif, jadi tidak dimainkan.</div>}
                        {spot && person && !cluesReady(spot.clues) && <div className={css.subText}>Lima cluenya belum lengkap, jadi belum dimainkan.</div>}
                      </td>
                      {!person && <td>
                        <select className={css.select} aria-label={`Tingkat soal ${name}`} value={item.hard ? "sulit" : "mudah"} disabled={busy}
                          onChange={e => void send({ action: "gts_bank_save", sessionId: session.id, spotId: item.spotId, hard: e.target.value === "sulit" }, `${name} menjadi soal ${e.target.value}.`)}>
                          <option value="mudah">Mudah</option>
                          <option value="sulit">Sulit</option>
                        </select>
                      </td>}
                      <td>
                        <button type="button" className={css.secondaryBtn} disabled={busy} aria-label={`Lepas ${name} dari ${session.title}`}
                          onClick={() => void send({ action: "gts_bank_remove", sessionId: session.id, spotId: item.spotId }, `${name} dilepas dari ${session.title}. ${person ? "Datanya tetap ada di daftar orang." : "Fotonya tetap ada di daftar foto."}`)}>
                          <Trash2 size={14} aria-hidden /> Lepas
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {free.length === 0 ? <p className={css.subText}>{person ? "Semua orang sudah ada di game ini. Tambah orang baru di daftar paling atas." : "Semua foto yang cocok sudah dipakai di game ini. Tambah foto baru di daftar Guess the Spot di atas."}</p> : (
          <div className={css.actionRow}>
            <label className={css.field}>{person ? "Orang baru" : "Soal baru"}
              <select className={css.select} aria-label={`Soal baru ${session.title}`} value={picked} disabled={busy} onChange={e => setPicked(e.target.value)}>
                <option value="">{person ? "Pilih orang" : "Pilih foto"}</option>
                {free.map(spot => <option key={spot.id} value={spot.id}>{spot.name}{person || spot.imageUrl ? "" : " · belum ada foto"}</option>)}
              </select>
            </label>
            {!person && <label className={css.field}>Tingkat soal
              <select className={css.select} aria-label={`Tingkat soal baru ${session.title}`} value={hard ? "sulit" : "mudah"} disabled={busy} onChange={e => setHard(e.target.value === "sulit")}>
                <option value="mudah">Mudah</option>
                <option value="sulit">Sulit</option>
              </select>
            </label>}
            <button type="button" className={css.primaryBtn} disabled={busy || !free.some(spot => spot.id === picked)}
              onClick={async () => { if (await send({ action: "gts_bank_save", sessionId: session.id, spotId: picked, hard: !person && hard }, `${byId.get(picked)!.name} ditambahkan ke ${session.title}.`)) setPicked(""); }}>
              <Plus size={14} aria-hidden /> {person ? "Masukkan orang" : "Tambah soal"}
            </button>
          </div>
        )}
      </>}
    </div>
  );
}
