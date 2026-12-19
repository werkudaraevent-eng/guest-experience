"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { ExternalLink, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { SAMPLE_GTS_SPOTS, type AdminGtsSpot, type GtsSpotCategory } from "@/lib/main-wam/admin/sample-admin-v2";
import {
  SAMPLE_BINGO_CELLS,
  SAMPLE_GROUPS_V2,
  SAMPLE_GTS_SESSIONS,
  SAMPLE_KARAOKE_BATTLES,
  SAMPLE_VOTE_SESSIONS,
  SAMPLE_WAHANA_RIDES,
  groupTotalScore,
} from "@/lib/main-wam/sample-v2";
import { mainWamAdminApi, mainWamAdminPath } from "@/lib/routes";
import css from "./game-admin.module.css";

type Tab = "gts" | "karaoke" | "bingo" | "wahana" | "vote" | "kuis" | "wlm";

type RideRow = {
  id: string;
  name: string;
  tier: "Ekstrem" | "Adrenalin" | "Seru" | "Santai";
  points: number;
  heightReq: string;
  photoRule: string;
  slotsPerGroup: number;
  active: boolean;
  reserve: boolean;
  imageUrl: string;
};

type GtsSessionRow = {
  id: string;
  title: string;
  exampleWindow: string;
  status: "belum" | "dibuka" | "selesai";
  levels: { level: number; label: string; grid: number; targetSec: number; pointsFast: number; pointsSlow: number; guessBonus: number; spotId: string }[];
};

type BingoCellRow = {
  id: string;
  row: number;
  col: number;
  category: "Rides" | "Arcade" | "Landmark" | "Chill";
  title: string;
  description: string;
  points: number;
};

type KaraokeRow = {
  id: string;
  time: string;
  groupA: string;
  groupB: string;
  status: "menunggu" | "berlangsung" | "selesai";
};

type VoteRow = {
  id: string;
  title: string;
  durationMin: number;
  status: "belum" | "dibuka" | "selesai";
  options: string;
  votersCount: number;
  totalVoters: number;
};

const TABS: { key: Tab; label: string }[] = [
  { key: "gts", label: "Guess the Spot" },
  { key: "karaoke", label: "Karaoke Battle" },
  { key: "bingo", label: "Night Bingo" },
  { key: "wahana", label: "Wahana JTP1" },
  { key: "vote", label: "Vote" },
  { key: "kuis", label: "Kuis live (Cadangan)" },
  { key: "wlm", label: "Poin WLM" },
];

const CATEGORY_LABELS: Record<GtsSpotCategory, string> = {
  lokasi: "Lokasi",
  meme: "Meme",
  teman: "Foto teman",
  lainnya: "Lainnya",
};

const GROUP_NAMES = SAMPLE_GROUPS_V2.map(g => g.name);

const WLM_ROWS = [
  { name: "Dewi", group: "Tugu", personal: 1307, bonus: 5220, size: 10 },
  { name: "Wira", group: "Coban Rondo", personal: 1200, bonus: 4934, size: 10 },
  { name: "Rani", group: "Paralayang", personal: 1420, bonus: 2520, size: 10 },
  { name: "Putra", group: "Kayutangan", personal: 1129, bonus: 3410, size: 10 },
  { name: "Ayu", group: "Jodipan", personal: 1084, bonus: 3480, size: 10 },
  { name: "Yoga", group: "Cangar", personal: 942, bonus: 3324, size: 10 },
];

const INITIAL_RIDES: RideRow[] = SAMPLE_WAHANA_RIDES.map((r, idx) => ({
  id: r.id,
  name: r.name,
  tier: r.tier as RideRow["tier"],
  points: r.points,
  heightReq: r.heightReq,
  photoRule: "Foto kelompok terlihat papan nama wahana.",
  slotsPerGroup: 3,
  active: r.active,
  reserve: Boolean(r.reserve),
  imageUrl: `/wam/demo/foto-${String((idx % 8) + 1).padStart(2, "0")}.svg`,
}));

const INITIAL_GTS_SESSIONS: GtsSessionRow[] = SAMPLE_GTS_SESSIONS.map((s, sIdx) => ({
  id: s.id,
  title: s.title,
  exampleWindow: s.exampleWindow,
  status: s.status === "open" ? "dibuka" : "belum",
  levels: s.levels.map((l, lIdx) => ({
    level: l.level,
    label: l.label,
    grid: l.grid,
    targetSec: l.targetSec,
    pointsFast: l.pointsFast,
    pointsSlow: l.pointsSlow,
    guessBonus: l.guessBonus,
    spotId: sIdx === 1 && lIdx === 0 ? "spot-6" : sIdx === 1 && lIdx === 1 ? "spot-7" : SAMPLE_GTS_SPOTS[(sIdx * 3 + lIdx) % SAMPLE_GTS_SPOTS.length].id,
  })),
}));

const INITIAL_BINGO: BingoCellRow[] = SAMPLE_BINGO_CELLS.map(c => ({
  id: c.id,
  row: c.row,
  col: c.col,
  category: c.category as BingoCellRow["category"],
  title: c.title,
  description: `Bukti foto kategori ${c.category} di area Batu Night Spectacular.`,
  points: c.points,
}));

const INITIAL_KARAOKE: KaraokeRow[] = SAMPLE_KARAOKE_BATTLES.map(b => ({
  id: b.id,
  time: b.time,
  groupA: b.groupA,
  groupB: b.groupB,
  status: b.status === "berlangsung" ? "berlangsung" : b.status === "selesai" ? "selesai" : "menunggu",
}));

const INITIAL_VOTES: VoteRow[] = SAMPLE_VOTE_SESSIONS.map(v => ({
  id: v.id,
  title: v.title,
  durationMin: v.durationMin,
  status: v.status === "dibuka" ? "dibuka" : v.status === "selesai" ? "selesai" : "belum",
  options: "Paralayang, Jodipan, Tugu, Kayutangan, Cangar, Coban Rondo",
  votersCount: v.votersCount,
  totalVoters: v.totalVoters,
}));

export function GameAdmin({ preview = false }: { preview?: boolean }) {
  const [tab, setTab] = useState<Tab>("gts");
  const [notice, setNotice] = useState("");
  const [showRanking, setShowRanking] = useState(false);

  // Guess the Spot state
  const [spots, setSpots] = useState<AdminGtsSpot[]>(SAMPLE_GTS_SPOTS);
  const [gtsSessions, setGtsSessions] = useState<GtsSessionRow[]>(INITIAL_GTS_SESSIONS);
  const [editingSpot, setEditingSpot] = useState<AdminGtsSpot | null>(null);

  // Wahana JTP1 state
  const [rides, setRides] = useState<RideRow[]>(INITIAL_RIDES);
  const [editingRide, setEditingRide] = useState<RideRow | null>(null);

  // Night Bingo state
  const [bingoCells, setBingoCells] = useState<BingoCellRow[]>(INITIAL_BINGO);
  const [editingCell, setEditingCell] = useState<BingoCellRow | null>(null);
  const [bingoAiPass, setBingoAiPass] = useState(85);
  const [bingoAiReview, setBingoAiReview] = useState(50);
  const [bingoMaxRetries, setBingoMaxRetries] = useState(5);

  // Karaoke state
  const [karaokeInclude, setKaraokeInclude] = useState(true);
  const [bodWeight, setBodWeight] = useState(60);
  const [battles, setBattles] = useState<KaraokeRow[]>(INITIAL_KARAOKE);
  const [editingBattle, setEditingBattle] = useState<KaraokeRow | null>(null);

  // Vote state
  const [votes, setVotes] = useState<VoteRow[]>(INITIAL_VOTES);
  const [editingVote, setEditingVote] = useState<VoteRow | null>(null);

  // WLM state
  const [wlmSent, setWlmSent] = useState(false);

  async function persist(section: string, payload: unknown, message: string) {
    setNotice(message);
    if (preview) return;
    try {
      await fetch(mainWamAdminApi.game, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, data: payload }),
      });
    } catch {
      // Tetap simpan di state lokal bila tabel game belum dimigrasi.
    }
  }

  function handleFilePreview(event: ChangeEvent<HTMLInputElement>, onUrl: (url: string) => void) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onUrl(URL.createObjectURL(file));
  }

  function saveSpot(spot: AdminGtsSpot) {
    const exists = spots.some(s => s.id === spot.id);
    const next = exists ? spots.map(s => (s.id === spot.id ? spot : s)) : [...spots, spot];
    setSpots(next);
    setEditingSpot(null);
    void persist("gts_spots", next, exists ? `Spot "${spot.name}" diperbarui.` : `Spot "${spot.name}" ditambahkan.`);
  }

  function deleteSpot(id: string) {
    const target = spots.find(s => s.id === id);
    const next = spots.filter(s => s.id !== id);
    setSpots(next);
    void persist("gts_spots", next, `Spot "${target?.name ?? ""}" dihapus.`);
  }

  function saveRide(ride: RideRow) {
    const exists = rides.some(r => r.id === ride.id);
    const next = exists ? rides.map(r => (r.id === ride.id ? ride : r)) : [...rides, ride];
    setRides(next);
    setEditingRide(null);
    void persist("wahana", next, exists ? `Wahana "${ride.name}" diperbarui.` : `Wahana "${ride.name}" ditambahkan.`);
  }

  function deleteRide(id: string) {
    const target = rides.find(r => r.id === id);
    const next = rides.filter(r => r.id !== id);
    setRides(next);
    void persist("wahana", next, `Wahana "${target?.name ?? ""}" dihapus.`);
  }

  function saveBingoCell(cell: BingoCellRow) {
    const next = bingoCells.map(c => (c.id === cell.id ? cell : c));
    setBingoCells(next);
    setEditingCell(null);
    void persist("bingo_cells", next, `Kotak Bingo "${cell.title}" diperbarui.`);
  }

  function saveBattle(battle: KaraokeRow) {
    const exists = battles.some(b => b.id === battle.id);
    const next = exists ? battles.map(b => (b.id === battle.id ? battle : b)) : [...battles, battle];
    setBattles(next);
    setEditingBattle(null);
    void persist("karaoke", next, exists ? `Pertandingan ${battle.groupA} vs ${battle.groupB} diperbarui.` : `Pertandingan ${battle.groupA} vs ${battle.groupB} ditambahkan.`);
  }

  function deleteBattle(id: string) {
    const next = battles.filter(b => b.id !== id);
    setBattles(next);
    void persist("karaoke", next, "Pertandingan karaoke dihapus.");
  }

  function saveVote(vote: VoteRow) {
    const exists = votes.some(v => v.id === vote.id);
    const next = exists ? votes.map(v => (v.id === vote.id ? vote : v)) : [...votes, vote];
    setVotes(next);
    setEditingVote(null);
    void persist("vote", next, exists ? `Sesi vote "${vote.title}" diperbarui.` : `Sesi vote "${vote.title}" ditambahkan.`);
  }

  function deleteVote(id: string) {
    const next = votes.filter(v => v.id !== id);
    setVotes(next);
    void persist("vote", next, "Sesi vote dihapus.");
  }

  return (
    <div className={css.wrap}>
      <div className={css.tabs} role="tablist" aria-label="Daftar game">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => { setTab(t.key); setNotice(""); }}
            className={`${css.tab} ${tab === t.key ? css.tabActive : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && <div className={css.statusNote} role="status">{notice}</div>}

      {tab === "gts" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Bank Spot Guess the Spot ({spots.length})</h2>
                <p className={css.cardSub}>Mendukung kategori Lokasi, Meme, Foto teman, atau Lainnya. Sesi 2 bebas memakai foto acak di luar lokasi.</p>
              </div>
              <button
                type="button"
                className={css.primaryBtn}
                onClick={() => setEditingSpot({ id: `spot-${Date.now()}`, name: "", category: "meme", imageUrl: "/wam/demo/foto-06.svg", distractors: ["", "", ""], active: true })}
              >
                <Plus size={16} aria-hidden /> Tambah spot
              </button>
            </div>

            {editingSpot && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>{spots.some(s => s.id === editingSpot.id) ? "Ubah spot" : "Spot baru"}</h3>
                <div className={css.actionRow}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview URL or static SVG */}
                  <img src={editingSpot.imageUrl} alt={editingSpot.name || "Pratinjau spot"} className={css.previewLarge} />
                  <label className={css.secondaryBtn}>
                    <ImagePlus size={16} aria-hidden /> Ganti foto
                    <input type="file" accept="image/*" hidden onChange={e => handleFilePreview(e, url => setEditingSpot({ ...editingSpot, imageUrl: url }))} />
                  </label>
                </div>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Nama jawaban
                    <input className={css.input} value={editingSpot.name} onChange={e => setEditingSpot({ ...editingSpot, name: e.target.value })} placeholder="Contoh: Meme Rapat Senin" />
                  </label>
                  <label className={css.field}>
                    Kategori
                    <select className={css.select} value={editingSpot.category} onChange={e => setEditingSpot({ ...editingSpot, category: e.target.value as GtsSpotCategory })}>
                      <option value="lokasi">Lokasi</option>
                      <option value="meme">Meme</option>
                      <option value="teman">Foto teman</option>
                      <option value="lainnya">Lainnya</option>
                    </select>
                  </label>
                  {[0, 1, 2].map(i => (
                    <label key={i} className={css.field}>
                      Pengecoh {i + 1}
                      <input
                        className={css.input}
                        value={editingSpot.distractors[i] ?? ""}
                        onChange={e => {
                          const next = [...editingSpot.distractors];
                          next[i] = e.target.value;
                          setEditingSpot({ ...editingSpot, distractors: next });
                        }}
                      />
                    </label>
                  ))}
                </div>
                <label className={css.checkRow}>
                  <input type="checkbox" checked={editingSpot.active} onChange={e => setEditingSpot({ ...editingSpot, active: e.target.checked })} />
                  Spot aktif dipakai di sesi
                </label>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={!editingSpot.name.trim()} onClick={() => saveSpot(editingSpot)}>Simpan spot</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingSpot(null)}>Batal</button>
                </div>
              </div>
            )}

            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead>
                  <tr>
                    <th>Foto &amp; Jawaban</th>
                    <th>Kategori</th>
                    <th>Pengecoh</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {spots.map(spot => (
                    <tr key={spot.id}>
                      <td>
                        <div className={css.thumbCell}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- local preview URL or static SVG */}
                          <img src={spot.imageUrl} alt={spot.name} className={css.thumb} />
                          <span className={css.bold}>{spot.name}</span>
                        </div>
                      </td>
                      <td><span className={css.pillNeutral}>{CATEGORY_LABELS[spot.category]}</span></td>
                      <td className={css.subText}>{spot.distractors.filter(Boolean).join(", ")}</td>
                      <td><span className={spot.active ? css.pillOk : css.pillNeutral}>{spot.active ? "Aktif" : "Nonaktif"}</span></td>
                      <td>
                        <div className={css.actionRow}>
                          <button type="button" className={css.secondaryBtn} onClick={() => setEditingSpot({ ...spot, distractors: [...spot.distractors] })}><Pencil size={14} aria-hidden /> Ubah</button>
                          <button type="button" className={css.dangerBtn} onClick={() => deleteSpot(spot.id)} aria-label={`Hapus ${spot.name}`}><Trash2 size={14} aria-hidden /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {gtsSessions.map(s => (
            <div key={s.id} className={css.card}>
              <div className={css.cardHead}>
                <div className={css.actionRow}>
                  <h3 className={css.cardTitle}>{s.title}</h3>
                  <span className={css.cardSub}>{s.exampleWindow}</span>
                </div>
                <select
                  className={css.select}
                  aria-label={`Status ${s.title}`}
                  value={s.status}
                  onChange={e => {
                    const next = gtsSessions.map(item => (item.id === s.id ? { ...item, status: e.target.value as GtsSessionRow["status"] } : item));
                    setGtsSessions(next);
                    void persist("gts_sessions", next, `Status ${s.title} diubah ke ${e.target.value}.`);
                  }}
                >
                  <option value="belum">Belum dibuka</option>
                  <option value="dibuka">Dibuka</option>
                  <option value="selesai">Selesai</option>
                </select>
              </div>
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    <tr>
                      <th>Slot</th>
                      <th>Kisi</th>
                      <th>Foto/Spot yang dipilih</th>
                      <th>Target (detik)</th>
                      <th>Poin cepat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.levels.map(l => (
                      <tr key={l.level}>
                        <td className={css.bold}>{l.label}</td>
                        <td>
                          <select
                            className={css.select}
                            aria-label={`Kisi ${s.title} ${l.label}`}
                            value={l.grid}
                            onChange={e => {
                              const grid = Number(e.target.value);
                              setGtsSessions(prev => prev.map(item => item.id !== s.id ? item : { ...item, levels: item.levels.map(lv => lv.level === l.level ? { ...lv, grid } : lv) }));
                            }}
                          >
                            {[4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}×{n}</option>)}
                          </select>
                        </td>
                        <td>
                          <select
                            className={css.select}
                            aria-label={`Spot ${s.title} ${l.label}`}
                            value={l.spotId}
                            onChange={e => {
                              const spotId = e.target.value;
                              const next = gtsSessions.map(item => item.id !== s.id ? item : { ...item, levels: item.levels.map(lv => lv.level === l.level ? { ...lv, spotId } : lv) });
                              setGtsSessions(next);
                              void persist("gts_sessions", next, `Slot ${l.label} di ${s.title} diperbarui.`);
                            }}
                          >
                            {spots.map(sp => (
                              <option key={sp.id} value={sp.id}>{sp.name} ({CATEGORY_LABELS[sp.category]})</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            className={css.input}
                            style={{ width: 92 }}
                            min={30}
                            value={l.targetSec}
                            onChange={e => {
                              const targetSec = Number(e.target.value) || 60;
                              setGtsSessions(prev => prev.map(item => item.id !== s.id ? item : { ...item, levels: item.levels.map(lv => lv.level === l.level ? { ...lv, targetSec } : lv) }));
                            }}
                          />
                        </td>
                        <td className={css.num}>{l.pointsFast}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "karaoke" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Karaoke Battle (Malam Hari 1)</h2>
                <p className={css.cardSub}>
                  Selasa 5 Jan 2027, 19.30 sampai 21.00. Kendali saat acara memakai{" "}
                  <Link href="/wam2026/kelola/game/karaoke" className={css.noteLink}>Ruang kontrol HP panitia</Link>.
                </p>
              </div>
              <button
                type="button"
                className={css.primaryBtn}
                onClick={() => setEditingBattle({ id: `kb-${Date.now()}`, time: "20.15", groupA: GROUP_NAMES[0], groupB: GROUP_NAMES[1], status: "menunggu" })}
              >
                <Plus size={16} aria-hidden /> Tambah pasangan
              </button>
            </div>
            <div className={css.actionRow}>
              <label className={css.checkRow}>
                <input type="checkbox" checked={karaokeInclude} onChange={e => setKaraokeInclude(e.target.checked)} />
                Ikut Klasemen WAM
              </label>
              <label className={css.field}>
                Bobot Juri BOD (%)
                <input type="number" className={css.input} style={{ width: 92 }} min={0} max={100} value={bodWeight} onChange={e => setBodWeight(Number(e.target.value) || 0)} />
              </label>
              <span className={css.cardSub}>Bobot Peserta: {Math.max(0, 100 - bodWeight)}%</span>
            </div>

            {editingBattle && (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Jam tampil
                    <input className={css.input} value={editingBattle.time} onChange={e => setEditingBattle({ ...editingBattle, time: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Kelompok A
                    <select className={css.select} value={editingBattle.groupA} onChange={e => setEditingBattle({ ...editingBattle, groupA: e.target.value })}>
                      {GROUP_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Kelompok B
                    <select className={css.select} value={editingBattle.groupB} onChange={e => setEditingBattle({ ...editingBattle, groupB: e.target.value })}>
                      {GROUP_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Status
                    <select className={css.select} value={editingBattle.status} onChange={e => setEditingBattle({ ...editingBattle, status: e.target.value as KaraokeRow["status"] })}>
                      <option value="menunggu">Menunggu</option>
                      <option value="berlangsung">Berlangsung</option>
                      <option value="selesai">Selesai</option>
                    </select>
                  </label>
                </div>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} onClick={() => saveBattle(editingBattle)}>Simpan pasangan</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingBattle(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead>
                <tr>
                  <th>Jam (Malam 1)</th>
                  <th>Pasangan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {battles.map(b => (
                  <tr key={b.id}>
                    <td>{b.time}</td>
                    <td className={css.bold}>{b.groupA} vs {b.groupB}</td>
                    <td><span className={css.pillNeutral}>{b.status}</span></td>
                    <td>
                      <div className={css.actionRow}>
                        <button type="button" className={css.secondaryBtn} onClick={() => setEditingBattle({ ...b })}><Pencil size={14} aria-hidden /> Ubah</button>
                        <button type="button" className={css.dangerBtn} onClick={() => deleteBattle(b.id)} aria-label={`Hapus ${b.groupA} vs ${b.groupB}`}><Trash2 size={14} aria-hidden /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "bingo" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Night Bingo · Batu Night Spectacular (Malam Hari 2)</h2>
            <p className={css.cardSub}>Rabu 6 Jan 2027, 19.30 sampai 21.00. Papan 4×4 (16 misi). Aturan prompt AI diatur di menu Verifikasi AI.</p>
            <div className={css.formGrid}>
              <label className={css.field}>
                Ambang AI lolos (%)
                <input type="number" className={css.input} min={50} max={100} value={bingoAiPass} onChange={e => setBingoAiPass(Number(e.target.value) || 85)} />
              </label>
              <label className={css.field}>
                Ambang AI tinjau (%)
                <input type="number" className={css.input} min={0} max={99} value={bingoAiReview} onChange={e => setBingoAiReview(Number(e.target.value) || 50)} />
              </label>
              <label className={css.field}>
                Maks kirim ulang
                <input type="number" className={css.input} min={1} max={10} value={bingoMaxRetries} onChange={e => setBingoMaxRetries(Number(e.target.value) || 5)} />
              </label>
            </div>
            <div>
              <button type="button" className={css.primaryBtn} onClick={() => void persist("bingo_settings", { bingoAiPass, bingoAiReview, bingoMaxRetries }, "Pengaturan ambang Night Bingo disimpan.")}>
                Simpan pengaturan Bingo
              </button>
            </div>

            {editingCell && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>Ubah kotak B{editingCell.row + 1}K{editingCell.col + 1}</h3>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Judul misi
                    <input className={css.input} value={editingCell.title} onChange={e => setEditingCell({ ...editingCell, title: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Kategori
                    <select className={css.select} value={editingCell.category} onChange={e => setEditingCell({ ...editingCell, category: e.target.value as BingoCellRow["category"] })}>
                      <option value="Rides">Rides</option>
                      <option value="Arcade">Arcade</option>
                      <option value="Landmark">Landmark</option>
                      <option value="Chill">Chill</option>
                    </select>
                  </label>
                  <label className={css.field}>
                    Poin
                    <input type="number" className={css.input} min={10} value={editingCell.points} onChange={e => setEditingCell({ ...editingCell, points: Number(e.target.value) || 10 })} />
                  </label>
                </div>
                <label className={css.field}>
                  Syarat bukti foto
                  <textarea className={css.textarea} value={editingCell.description} onChange={e => setEditingCell({ ...editingCell, description: e.target.value })} />
                </label>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} onClick={() => saveBingoCell(editingCell)}>Simpan kotak</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingCell(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead>
                <tr>
                  <th>Posisi</th>
                  <th>Kategori</th>
                  <th>Misi &amp; syarat</th>
                  <th className={css.num}>Poin</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {bingoCells.map(c => (
                  <tr key={c.id}>
                    <td>B{c.row + 1}K{c.col + 1}</td>
                    <td><span className={css.pillNeutral}>{c.category}</span></td>
                    <td>
                      <div className={css.bold}>{c.title}</div>
                      <div className={css.subText}>{c.description}</div>
                    </td>
                    <td className={css.num}>{c.points}</td>
                    <td>
                      <button type="button" className={css.secondaryBtn} onClick={() => setEditingCell({ ...c })}><Pencil size={14} aria-hidden /> Ubah</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "wahana" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Wahana Jatim Park 1 ({rides.length})</h2>
                <p className={css.cardSub}>Ubah foto, nama, tingkat, poin, syarat tinggi badan, aturan foto, dan kuota slot per kelompok.</p>
              </div>
              <button
                type="button"
                className={css.primaryBtn}
                onClick={() => setEditingRide({ id: `ride-${Date.now()}`, name: "", tier: "Seru", points: 100, heightReq: "Min 120 cm", photoRule: "Foto kelompok terlihat nama wahana.", slotsPerGroup: 3, active: true, reserve: false, imageUrl: "/wam/demo/foto-04.svg" })}
              >
                <Plus size={16} aria-hidden /> Tambah wahana
              </button>
            </div>

            {editingRide && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>{rides.some(r => r.id === editingRide.id) ? "Ubah wahana" : "Wahana baru"}</h3>
                <div className={css.actionRow}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview URL or static SVG */}
                  <img src={editingRide.imageUrl} alt={editingRide.name || "Pratinjau wahana"} className={css.previewLarge} />
                  <label className={css.secondaryBtn}>
                    <ImagePlus size={16} aria-hidden /> Ganti foto
                    <input type="file" accept="image/*" hidden onChange={e => handleFilePreview(e, url => setEditingRide({ ...editingRide, imageUrl: url }))} />
                  </label>
                </div>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Nama wahana
                    <input className={css.input} value={editingRide.name} onChange={e => setEditingRide({ ...editingRide, name: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Tingkat
                    <select className={css.select} value={editingRide.tier} onChange={e => setEditingRide({ ...editingRide, tier: e.target.value as RideRow["tier"] })}>
                      <option value="Ekstrem">Ekstrem</option>
                      <option value="Adrenalin">Adrenalin</option>
                      <option value="Seru">Seru</option>
                      <option value="Santai">Santai</option>
                    </select>
                  </label>
                  <label className={css.field}>
                    Poin
                    <input type="number" className={css.input} min={10} value={editingRide.points} onChange={e => setEditingRide({ ...editingRide, points: Number(e.target.value) || 10 })} />
                  </label>
                  <label className={css.field}>
                    Syarat tinggi / usia
                    <input className={css.input} value={editingRide.heightReq} onChange={e => setEditingRide({ ...editingRide, heightReq: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Slot per kelompok
                    <input type="number" className={css.input} min={1} max={10} value={editingRide.slotsPerGroup} onChange={e => setEditingRide({ ...editingRide, slotsPerGroup: Number(e.target.value) || 3 })} />
                  </label>
                </div>
                <label className={css.field}>
                  Aturan bukti foto
                  <textarea className={css.textarea} value={editingRide.photoRule} onChange={e => setEditingRide({ ...editingRide, photoRule: e.target.value })} />
                </label>
                <div className={css.actionRow}>
                  <label className={css.checkRow}>
                    <input type="checkbox" checked={editingRide.active} onChange={e => setEditingRide({ ...editingRide, active: e.target.checked })} />
                    Aktif
                  </label>
                  <label className={css.checkRow}>
                    <input type="checkbox" checked={editingRide.reserve} onChange={e => setEditingRide({ ...editingRide, reserve: e.target.checked })} />
                    Wahana cadangan
                  </label>
                </div>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={!editingRide.name.trim()} onClick={() => saveRide(editingRide)}>Simpan wahana</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingRide(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead>
                <tr>
                  <th>Foto &amp; Wahana</th>
                  <th>Tingkat</th>
                  <th className={css.num}>Poin</th>
                  <th>Syarat</th>
                  <th>Slot</th>
                  <th>Aktif</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rides.map(r => (
                  <tr key={r.id}>
                    <td>
                      <div className={css.thumbCell}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- local preview URL or static SVG */}
                        <img src={r.imageUrl} alt={r.name} className={css.thumb} />
                        <div>
                          <div className={css.bold}>{r.name}{r.reserve ? " (Cadangan)" : ""}</div>
                          <div className={css.subText}>{r.photoRule}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={css.pillNeutral}>{r.tier}</span></td>
                    <td className={css.num}>{r.points}</td>
                    <td>{r.heightReq}</td>
                    <td>{r.slotsPerGroup}</td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Aktifkan ${r.name}`}
                        checked={r.active}
                        onChange={e => setRides(prev => prev.map(item => (item.id === r.id ? { ...item, active: e.target.checked } : item)))}
                      />
                    </td>
                    <td>
                      <div className={css.actionRow}>
                        <button type="button" className={css.secondaryBtn} onClick={() => setEditingRide({ ...r })}><Pencil size={14} aria-hidden /> Ubah</button>
                        <button type="button" className={css.dangerBtn} onClick={() => deleteRide(r.id)} aria-label={`Hapus ${r.name}`}><Trash2 size={14} aria-hidden /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "vote" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <h2 className={css.cardTitle}>Sesi Vote ({votes.length})</h2>
              <button
                type="button"
                className={css.primaryBtn}
                onClick={() => setEditingVote({ id: `vote-${Date.now()}`, title: "", durationMin: 5, status: "belum", options: GROUP_NAMES.join(", "), votersCount: 0, totalVoters: 60 })}
              >
                <Plus size={16} aria-hidden /> Tambah sesi vote
              </button>
            </div>
            {editingVote && (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Judul sesi vote
                    <input className={css.input} value={editingVote.title} onChange={e => setEditingVote({ ...editingVote, title: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Durasi (menit)
                    <input type="number" className={css.input} min={1} max={60} value={editingVote.durationMin} onChange={e => setEditingVote({ ...editingVote, durationMin: Number(e.target.value) || 5 })} />
                  </label>
                  <label className={css.field}>
                    Status
                    <select className={css.select} value={editingVote.status} onChange={e => setEditingVote({ ...editingVote, status: e.target.value as VoteRow["status"] })}>
                      <option value="belum">Belum dibuka</option>
                      <option value="dibuka">Dibuka</option>
                      <option value="selesai">Selesai</option>
                    </select>
                  </label>
                </div>
                <label className={css.field}>
                  Opsi / kandidat (pisahkan koma)
                  <textarea className={css.textarea} value={editingVote.options} onChange={e => setEditingVote({ ...editingVote, options: e.target.value })} />
                </label>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={!editingVote.title.trim()} onClick={() => saveVote(editingVote)}>Simpan sesi vote</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingVote(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead>
                <tr>
                  <th>Sesi Vote</th>
                  <th>Durasi</th>
                  <th>Status</th>
                  <th className={css.num}>Pemilih</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {votes.map(v => (
                  <tr key={v.id}>
                    <td>
                      <div className={css.bold}>{v.title}</div>
                      <div className={css.subText}>{v.options}</div>
                    </td>
                    <td>{v.durationMin} menit</td>
                    <td><span className={v.status === "dibuka" ? css.pillOk : css.pillNeutral}>{v.status}</span></td>
                    <td className={css.num}>{v.votersCount} / {v.totalVoters}</td>
                    <td>
                      <div className={css.actionRow}>
                        <button type="button" className={css.secondaryBtn} onClick={() => setEditingVote({ ...v })}><Pencil size={14} aria-hidden /> Ubah</button>
                        <button type="button" className={css.dangerBtn} onClick={() => deleteVote(v.id)} aria-label={`Hapus ${v.title}`}><Trash2 size={14} aria-hidden /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "kuis" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Kuis live (Cadangan indoor)</h2>
                <p className={css.cardSub}>Tetap disiapkan standby di dalam bagian Game sebagai cadangan bila cuaca hujan dan sesi luar ruangan harus dipindah ke dalam ruangan.</p>
              </div>
              <span className={css.pillWarn}>Standby</span>
            </div>
            <div className={css.actionRow}>
              <Link href={mainWamAdminPath.quizzes} className={css.primaryBtn}>
                Buka pengelola soal Kuis live <ExternalLink size={15} aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      )}

      {tab === "wlm" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Kirim poin ke WLM</h2>
            <label className={css.checkRow}>
              <input type="checkbox" checked={showRanking} onChange={e => { setShowRanking(e.target.checked); void persist("ranking", { showRanking: e.target.checked }, e.target.checked ? "Ranking ditampilkan di dashboard peserta." : "Ranking disembunyikan dari dashboard peserta."); }} />
              Tampilkan ranking di dashboard peserta
            </label>
            <p className={css.cardSub}>Hanya admin desktop yang dapat mengirim poin ke WLM sesudah Grand Reveal di Award Night. Rumus: Pribadi + pembulatan atas (Bonus kelompok ÷ jumlah anggota). Faktor WLM ×1.</p>
            <p className={css.cardSub}>Total skor kelompok saat ini: {SAMPLE_GROUPS_V2.map(g => `${g.name} ${groupTotalScore(g)}`).join(" · ")}</p>
          </div>
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead>
                <tr>
                  <th>Nama (contoh)</th>
                  <th>Kelompok</th>
                  <th className={css.num}>Pribadi</th>
                  <th className={css.num}>Bagian bonus</th>
                  <th className={css.num}>Total WLM</th>
                </tr>
              </thead>
              <tbody>
                {WLM_ROWS.map(r => {
                  const share = Math.ceil(r.bonus / r.size);
                  return (
                    <tr key={r.name}>
                      <td className={css.bold}>{r.name}</td>
                      <td>{r.group}</td>
                      <td className={css.num}>{r.personal.toLocaleString("id-ID")}</td>
                      <td className={css.num}>{share.toLocaleString("id-ID")}</td>
                      <td className={`${css.num} ${css.bold}`}>{(r.personal + share).toLocaleString("id-ID")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={css.actionRow}>
            <button type="button" className={`${css.primaryBtn} ${wlmSent ? css.undoBtn : ""}`} onClick={() => setWlmSent(v => !v)}>
              {wlmSent ? "Batalkan kiriman WLM" : "Kirim poin ke WLM"}
            </button>
            {wlmSent && <span className={css.pillOk}>Terkirim ke WLM (simulasi lokal)</span>}
          </div>
        </section>
      )}
    </div>
  );
}
