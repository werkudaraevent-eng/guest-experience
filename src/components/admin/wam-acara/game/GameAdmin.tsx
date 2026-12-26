"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { FerrisWheel, Grid3x3, ImageOff, ImagePlus, MapPin, MicVocal, Pencil, Plus, Trash2, Trophy, Vote } from "lucide-react";
import {
  BINGO_SIZE,
  sampleGameAdminData,
  splitOptions,
  type BattleStatus,
  type BingoCategory,
  type GameAction,
  type GameAdminData,
  type GameStatus,
  type RideTier,
} from "@/lib/main-wam/admin/game-data";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import type { GtsSpotCategory } from "@/lib/main-wam/admin/sample-admin-v2";
import { mainWamAdminApi, mainWamAdminPath } from "@/lib/routes";
import type { LayarGame } from "@/lib/main-wam/layar";
import { LayarCard } from "./LayarCard";
import css from "./game-admin.module.css";

// Kuis live has its own page tab (tabs.ts, mainWamModuleTabs); it is not repeated here (24 Dec 2026).
type Tab = "gts" | "karaoke" | "bingo" | "wahana" | "vote" | "wlm";

type SpotDraft = { id?: string; name: string; category: GtsSpotCategory; distractors: string[]; active: boolean; imageUrl: string | null };
type RideDraft = {
  id?: string; name: string; tier: RideTier; points: number; heightReq: string; photoRule: string;
  slotsPerGroup: number; active: boolean; reserve: boolean; imageUrl: string | null;
};
type CellDraft = { row: number; col: number; category: BingoCategory; title: string; description: string; points: number; saved: boolean };
type BattleDraft = { id?: string; time: string; groupAId: string; groupBId: string; status: BattleStatus };
type VoteDraft = { id?: string; title: string; durationMin: number; status: GameStatus; options: string };

const TABS: { key: Tab; label: string }[] = [
  { key: "gts", label: "Guess the Spot" },
  { key: "karaoke", label: "Karaoke Battle" },
  { key: "bingo", label: "Night Bingo" },
  { key: "wahana", label: "Wahana JTP1" },
  { key: "vote", label: "Vote" },
  { key: "wlm", label: "Poin WLM" },
];

const TAB_LAYAR: Partial<Record<Tab, LayarGame>> = { gts: "guess-the-spot", karaoke: "karaoke", bingo: "night-bingo", wahana: "wahana", vote: "vote" };

const CATEGORY_LABELS: Record<GtsSpotCategory, string> = { lokasi: "Lokasi", meme: "Meme", teman: "Foto teman", lainnya: "Lainnya" };
const STATUS_LABELS: Record<GameStatus, string> = { belum: "Belum dibuka", dibuka: "Dibuka", selesai: "Selesai" };
const BATTLE_LABELS: Record<BattleStatus, string> = { menunggu: "Menunggu", berlangsung: "Berlangsung", selesai: "Selesai" };

function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <div className={css.empty}>{icon}<strong>{title}</strong><span>{children}</span></div>;
}

function Photo({ url, alt, large = false }: { url: string | null; alt: string; large?: boolean }) {
  if (!url) return <span className={css.thumbEmpty} style={large ? { width: 120, height: 120 } : undefined} aria-label="Belum ada foto"><ImageOff size={18} aria-hidden /></span>;
  // eslint-disable-next-line @next/next/no-img-element -- signed storage address or a local preview
  return <img src={url} alt={alt} className={large ? css.previewLarge : css.thumb} />;
}

/**
 * Admin WAM 2026 → Game dan WLM. With `initial` (the real page) every change goes to the game
 * tables and the page shows what the database answered; without it (dev preview) it shows the
 * sample data and saves nothing.
 */
export function GameAdmin({ preview: previewProp = false, initial }: { preview?: boolean; initial?: GameAdminData }) {
  const preview = previewProp || !initial;
  const [data, setData] = useState<GameAdminData>(() => initial ?? sampleGameAdminData());
  const [tab, setTab] = useState<Tab>("gts");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const [editingSpot, setEditingSpot] = useState<SpotDraft | null>(null);
  const [newSession, setNewSession] = useState("");
  const [editingRide, setEditingRide] = useState<RideDraft | null>(null);
  const [editingCell, setEditingCell] = useState<CellDraft | null>(null);
  const [bingoSettings, setBingoSettings] = useState(data.bingoSettings);
  const [karaoke, setKaraoke] = useState(data.karaoke);
  const [editingBattle, setEditingBattle] = useState<BattleDraft | null>(null);
  const [editingVote, setEditingVote] = useState<VoteDraft | null>(null);

  const groupName = (id: string | null) => data.groups.find(group => group.id === id)?.name ?? "-";
  const spotsById = new Map(data.spots.map(spot => [spot.id, spot]));

  function apply(next: GameAdminData) {
    setData(next);
    setBingoSettings(next.bingoSettings);
    setKaraoke(next.karaoke);
  }

  /** Sends one change; true when the database took it. The page then shows what the server answered. */
  async function send(action: GameAction, done: string): Promise<boolean> {
    if (preview) { setNotice({ text: "Pratinjau: perubahan tidak disimpan.", error: false }); return true; }
    setBusy(true);
    try {
      const response = await fetch(mainWamAdminApi.game, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: GameAdminData; message?: string } | null;
      if (!response.ok || !body?.ok || !body.data) {
        setNotice({ text: body?.message ?? "Belum tersimpan. Periksa koneksi lalu coba lagi.", error: true });
        return false;
      }
      apply(body.data);
      setNotice({ text: done, error: false });
      return true;
    } catch {
      setNotice({ text: "Belum tersimpan. Periksa koneksi lalu coba lagi.", error: true });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>, kind: "spot" | "ride", id: string | undefined, onUrl: (url: string | null) => void) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (preview) { onUrl(URL.createObjectURL(file)); return; }
    if (!id) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("kind", kind);
      form.set("id", id);
      form.set("file", file);
      const response = await fetch(mainWamAdminApi.game, { method: "POST", credentials: "same-origin", body: form });
      const body = await response.json().catch(() => null) as { ok?: boolean; data?: GameAdminData; message?: string } | null;
      if (!response.ok || !body?.ok || !body.data) {
        setNotice({ text: body?.message ?? "Foto belum tersimpan. Coba lagi.", error: true });
        return;
      }
      apply(body.data);
      const list = kind === "spot" ? body.data.spots : body.data.rides;
      onUrl(list.find(item => item.id === id)?.imageUrl ?? null);
      setNotice({ text: "Foto disimpan.", error: false });
    } catch {
      setNotice({ text: "Foto belum tersimpan. Periksa koneksi lalu coba lagi.", error: true });
    } finally {
      setBusy(false);
    }
  }

  function photoPicker(kind: "spot" | "ride", id: string | undefined, onUrl: (url: string | null) => void) {
    if (!preview && !id) return <span className={css.subText}>Simpan dulu, lalu tambahkan foto.</span>;
    return (
      <label className={css.secondaryBtn} aria-disabled={busy}>
        <ImagePlus size={16} aria-hidden /> Ganti foto
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={e => void uploadPhoto(e, kind, id, onUrl)} />
      </label>
    );
  }

  async function saveSpot(draft: SpotDraft) {
    const ok = await send(
      { action: "spot_save", id: draft.id, name: draft.name, category: draft.category, distractors: draft.distractors.map(d => d.trim()).filter(Boolean), active: draft.active },
      draft.id ? `Spot "${draft.name}" diperbarui.` : `Spot "${draft.name}" ditambahkan. Sekarang tambahkan fotonya.`,
    );
    if (ok) setEditingSpot(null);
  }

  async function saveRide(draft: RideDraft) {
    const ok = await send({
      action: "ride_save", id: draft.id, name: draft.name, tier: draft.tier, points: draft.points, heightReq: draft.heightReq,
      photoRule: draft.photoRule, slotsPerGroup: draft.slotsPerGroup, active: draft.active, reserve: draft.reserve,
    }, draft.id ? `Wahana "${draft.name}" diperbarui.` : `Wahana "${draft.name}" ditambahkan.`);
    if (ok) setEditingRide(null);
  }

  async function saveCell(draft: CellDraft) {
    const ok = await send(
      { action: "bingo_cell_save", row: draft.row, col: draft.col, category: draft.category, title: draft.title, description: draft.description, points: draft.points },
      `Kotak B${draft.row + 1}K${draft.col + 1} disimpan.`,
    );
    if (ok) setEditingCell(null);
  }

  async function saveBattle(draft: BattleDraft) {
    const ok = await send(
      { action: "karaoke_save", id: draft.id, time: draft.time, groupAId: draft.groupAId, groupBId: draft.groupBId, status: draft.status },
      `Pasangan ${groupName(draft.groupAId)} vs ${groupName(draft.groupBId)} disimpan.`,
    );
    if (ok) setEditingBattle(null);
  }

  async function saveVote(draft: VoteDraft) {
    const options = splitOptions(draft.options);
    if (options.length < 2) { setNotice({ text: "Isi minimal dua opsi, dipisah koma.", error: true }); return; }
    const ok = await send(
      { action: "vote_save", id: draft.id, title: draft.title, durationMin: draft.durationMin, status: draft.status, options },
      `Sesi vote "${draft.title}" disimpan.`,
    );
    if (ok) setEditingVote(null);
  }

  /** Every delete asks first, naming the item, in the danger colour. */
  async function remove(title: string, body: string, confirmLabel: string, action: GameAction, done: string) {
    if (await confirm({ title, body: `${body} Tidak bisa dibatalkan.`, confirmLabel, danger: true })) await send(action, done);
  }

  async function replaceLinks() {
    const ok = await confirm({
      title: "Ganti tautan layar TV?", body: "Tautan kelima game berubah. TV yang sedang memakai tautan lama berhenti dan harus dibuka ulang dengan yang baru.",
      confirmLabel: "Ganti tautan", danger: true,
    });
    if (ok) await send({ action: "layar_ganti" }, "Tautan layar TV kelima game diganti.");
  }

  const layar = data.layar.find(link => link.game === TAB_LAYAR[tab]);

  const newBattle = (): BattleDraft => ({
    time: "19.30", groupAId: data.groups[0]?.id ?? "", groupBId: data.groups[1]?.id ?? "", status: "menunggu",
  });

  return (
    <div className={css.wrap}>
      <div className={css.tabs} role="tablist" aria-label="Daftar game">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => { setTab(t.key); setNotice(null); }}
            className={`${css.tab} ${tab === t.key ? css.tabActive : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && <div className={notice.error ? css.errorNote : css.statusNote} role={notice.error ? "alert" : "status"}>{notice.text}</div>}

      {layar && <LayarCard key={layar.path} link={layar} busy={busy} onReplace={() => void replaceLinks()} />}

      {tab === "gts" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Bank Spot Guess the Spot ({data.spots.length})</h2>
                <p className={css.cardSub}>Kategori Lokasi, Meme, Foto teman, atau Lainnya. Sesi 2 boleh memakai foto acak di luar lokasi.</p>
              </div>
              <button type="button" className={css.primaryBtn} disabled={busy} onClick={() => setEditingSpot({ name: "", category: "lokasi", distractors: ["", "", ""], active: true, imageUrl: null })}>
                <Plus size={16} aria-hidden /> Tambah spot
              </button>
            </div>

            {editingSpot && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>{editingSpot.id ? "Ubah spot" : "Spot baru"}</h3>
                <div className={css.actionRow}>
                  <Photo url={editingSpot.imageUrl} alt={editingSpot.name || "Pratinjau spot"} large />
                  {photoPicker("spot", editingSpot.id, url => setEditingSpot(current => (current ? { ...current, imageUrl: url } : current)))}
                </div>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Nama jawaban
                    <input className={css.input} value={editingSpot.name} maxLength={80} onChange={e => setEditingSpot({ ...editingSpot, name: e.target.value })} placeholder="Contoh: Alun-Alun Kota Batu" />
                  </label>
                  <label className={css.field}>
                    Kategori
                    <select className={css.select} value={editingSpot.category} onChange={e => setEditingSpot({ ...editingSpot, category: e.target.value as GtsSpotCategory })}>
                      {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  {[0, 1, 2].map(i => (
                    <label key={i} className={css.field}>
                      Pengecoh {i + 1}
                      <input
                        className={css.input}
                        maxLength={80}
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
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingSpot.name.trim()} onClick={() => void saveSpot(editingSpot)}>Simpan spot</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingSpot(null)}>Batal</button>
                </div>
              </div>
            )}

            {data.spots.length === 0 ? (
              <Empty icon={<MapPin size={28} aria-hidden />} title="Belum ada spot">Tambah spot pertama: foto, nama jawaban, dan tiga pengecoh.</Empty>
            ) : (
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    <tr><th>Foto &amp; Jawaban</th><th>Kategori</th><th>Pengecoh</th><th>Status</th><th>Aksi</th></tr>
                  </thead>
                  <tbody>
                    {data.spots.map(spot => (
                      <tr key={spot.id}>
                        <td>
                          <div className={css.thumbCell}>
                            <Photo url={spot.imageUrl} alt={spot.name} />
                            <span className={css.bold}>{spot.name}</span>
                          </div>
                        </td>
                        <td><span className={css.pillNeutral}>{CATEGORY_LABELS[spot.category] ?? spot.category}</span></td>
                        <td className={css.subText}>{spot.distractors.filter(Boolean).join(", ") || "-"}</td>
                        <td><span className={spot.active ? css.pillOk : css.pillNeutral}>{spot.active ? "Aktif" : "Nonaktif"}</span></td>
                        <td>
                          <div className={css.actionRow}>
                            <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingSpot({ ...spot, distractors: [...spot.distractors, "", "", ""].slice(0, 3) })}><Pencil size={14} aria-hidden /> Ubah</button>
                            <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus spot ${spot.name}?`, "Spot dan fotonya hilang dari bank spot. Slot sesi yang memakainya jadi kosong.", "Hapus spot", { action: "spot_delete", id: spot.id }, `Spot "${spot.name}" dihapus.`)} aria-label={`Hapus ${spot.name}`}><Trash2 size={14} aria-hidden /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={css.card}>
            <h2 className={css.cardTitle}>Sesi Guess the Spot ({data.gtsSessions.length})</h2>
            <p className={css.cardSub}>Setiap sesi punya 5 slot: Tingkat 1 sampai 4 dan Bonus. Pilih spot untuk tiap slot.</p>
            <div className={css.actionRow}>
              <label className={css.field}>
                Nama sesi baru
                <input className={css.input} value={newSession} maxLength={80} onChange={e => setNewSession(e.target.value)} placeholder="Contoh: Sesi 1 · Berangkat" />
              </label>
              <button
                type="button"
                className={css.primaryBtn}
                disabled={busy || !newSession.trim()}
                onClick={async () => { if (await send({ action: "gts_session_add", title: newSession.trim() }, `Sesi "${newSession.trim()}" ditambahkan.`)) setNewSession(""); }}
              >
                <Plus size={16} aria-hidden /> Tambah sesi
              </button>
            </div>
          </div>

          {data.gtsSessions.length === 0 && (
            <Empty icon={<MapPin size={28} aria-hidden />} title="Belum ada sesi">Agenda memuat GTS Sesi 1 dan Sesi 2 di kereta. Tambahkan keduanya di atas.</Empty>
          )}

          {data.gtsSessions.map(s => (
            <div key={s.id} className={css.card}>
              <div className={css.cardHead}>
                <div className={css.actionRow}>
                  <h3 className={css.cardTitle}>{s.title}</h3>
                  {s.window && <span className={css.cardSub}>{s.window}</span>}
                </div>
                <div className={css.actionRow}>
                  <select
                    className={css.select}
                    aria-label={`Status ${s.title}`}
                    value={s.status}
                    disabled={busy}
                    onChange={e => void send({ action: "gts_session_status", id: s.id, status: e.target.value as GameStatus }, `Status ${s.title}: ${STATUS_LABELS[e.target.value as GameStatus]}.`)}
                  >
                    {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus sesi ${s.title}?`, "Sesi dan kelima slotnya ikut terhapus.", "Hapus sesi", { action: "gts_session_delete", id: s.id }, `Sesi "${s.title}" dihapus.`)} aria-label={`Hapus ${s.title}`}><Trash2 size={14} aria-hidden /></button>
                </div>
              </div>
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    <tr><th>Slot</th><th>Kisi</th><th>Spot</th><th>Target (detik)</th><th className={css.num}>Poin cepat</th></tr>
                  </thead>
                  <tbody>
                    {s.levels.map(l => {
                      const slot = (patch: Partial<{ grid: number; targetSec: number; spotId: string | null }>) =>
                        void send({ action: "gts_slot_save", sessionId: s.id, level: l.level, grid: l.grid, targetSec: l.targetSec, spotId: l.spotId, ...patch }, `Slot ${l.label} di ${s.title} disimpan.`);
                      const chosen = l.spotId ? spotsById.get(l.spotId) : undefined;
                      return (
                        <tr key={l.level}>
                          <td className={css.bold}>{l.label}</td>
                          <td>
                            <select className={css.select} aria-label={`Kisi ${s.title} ${l.label}`} value={l.grid} disabled={busy} onChange={e => slot({ grid: Number(e.target.value) })}>
                              {[4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}×{n}</option>)}
                            </select>
                          </td>
                          <td>
                            <select className={css.select} aria-label={`Spot ${s.title} ${l.label}`} value={l.spotId ?? ""} disabled={busy} onChange={e => slot({ spotId: e.target.value || null })}>
                              <option value="">Belum dipilih</option>
                              {data.spots.map(sp => <option key={sp.id} value={sp.id}>{sp.name} ({CATEGORY_LABELS[sp.category] ?? sp.category}){sp.active ? "" : " · nonaktif"}</option>)}
                            </select>
                            {chosen && !chosen.imageUrl && <div className={css.subText}>Spot ini belum punya foto.</div>}
                          </td>
                          <td>
                            <input
                              type="number"
                              className={css.input}
                              style={{ width: 92 }}
                              min={10}
                              max={1800}
                              defaultValue={l.targetSec}
                              key={`${s.id}-${l.level}-${l.targetSec}`}
                              aria-label={`Target detik ${s.title} ${l.label}`}
                              disabled={busy}
                              onBlur={e => { const value = Number(e.target.value); if (value && value !== l.targetSec) slot({ targetSec: value }); }}
                            />
                          </td>
                          <td className={css.num}>{l.pointsFast}</td>
                        </tr>
                      );
                    })}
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
                <h2 className={css.cardTitle}>Karaoke Battle</h2>
                <p className={css.cardSub}>
                  Kendali saat acara memakai <Link href="/wam2026/kelola/game/karaoke" className={css.noteLink}>Ruang kontrol HP panitia</Link>.
                </p>
              </div>
              <button type="button" className={css.primaryBtn} disabled={busy || data.groups.length < 2} onClick={() => setEditingBattle(newBattle())}>
                <Plus size={16} aria-hidden /> Tambah pasangan
              </button>
            </div>
            <div className={css.actionRow}>
              <label className={css.checkRow}>
                <input type="checkbox" checked={karaoke.includeStandings} onChange={e => setKaraoke({ ...karaoke, includeStandings: e.target.checked })} />
                Ikut Klasemen WAM
              </label>
              <label className={css.field}>
                Bobot Juri BOD (%)
                <input type="number" className={css.input} style={{ width: 92 }} min={0} max={100} value={karaoke.bodWeight} onChange={e => setKaraoke({ ...karaoke, bodWeight: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
              </label>
              <span className={css.cardSub}>Bobot Peserta: {100 - karaoke.bodWeight}%</span>
              <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => void send({ action: "karaoke_state", ...karaoke }, "Pengaturan Karaoke disimpan.")}>Simpan pengaturan</button>
            </div>

            {editingBattle && (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Jam tampil
                    <input className={css.input} value={editingBattle.time} onChange={e => setEditingBattle({ ...editingBattle, time: e.target.value })} placeholder="20.15" />
                  </label>
                  <label className={css.field}>
                    Kelompok A
                    <select className={css.select} value={editingBattle.groupAId} onChange={e => setEditingBattle({ ...editingBattle, groupAId: e.target.value })}>
                      {data.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Kelompok B
                    <select className={css.select} value={editingBattle.groupBId} onChange={e => setEditingBattle({ ...editingBattle, groupBId: e.target.value })}>
                      {data.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Status
                    <select className={css.select} value={editingBattle.status} onChange={e => setEditingBattle({ ...editingBattle, status: e.target.value as BattleStatus })}>
                      {Object.entries(BATTLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={busy || editingBattle.groupAId === editingBattle.groupBId} onClick={() => void saveBattle(editingBattle)}>Simpan pasangan</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingBattle(null)}>Batal</button>
                  {editingBattle.groupAId === editingBattle.groupBId && <span className={css.subText}>Pilih dua kelompok yang berbeda.</span>}
                </div>
              </div>
            )}
          </div>
          {data.battles.length === 0 ? (
            <Empty icon={<MicVocal size={28} aria-hidden />} title="Belum ada pasangan tanding">Tambah pasangan kelompok dan jam tampilnya.</Empty>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead><tr><th>Jam</th><th>Pasangan</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {data.battles.map(b => (
                    <tr key={b.id}>
                      <td>{b.time}</td>
                      <td className={css.bold}>{groupName(b.groupAId)} vs {groupName(b.groupBId)}</td>
                      <td><span className={css.pillNeutral}>{BATTLE_LABELS[b.status] ?? b.status}</span></td>
                      <td>
                        <div className={css.actionRow}>
                          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingBattle({ id: b.id, time: b.time, groupAId: b.groupAId ?? "", groupBId: b.groupBId ?? "", status: b.status })}><Pencil size={14} aria-hidden /> Ubah</button>
                          <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus pasangan ${groupName(b.groupAId)} vs ${groupName(b.groupBId)}?`, `Jadwal tanding jam ${b.time} hilang dari daftar.`, "Hapus pasangan", { action: "karaoke_delete", id: b.id }, "Pasangan dihapus.")} aria-label={`Hapus ${groupName(b.groupAId)} vs ${groupName(b.groupBId)}`}><Trash2 size={14} aria-hidden /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "bingo" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Night Bingo · Batu Night Spectacular</h2>
            <p className={css.cardSub}>Papan 4×4 (16 misi). Aturan prompt AI diatur di menu Verifikasi AI.</p>
            <div className={css.formGrid}>
              <label className={css.field}>
                Ambang AI lolos (%)
                <input type="number" className={css.input} min={50} max={100} value={bingoSettings.aiPass} onChange={e => setBingoSettings({ ...bingoSettings, aiPass: Number(e.target.value) || 0 })} />
              </label>
              <label className={css.field}>
                Ambang AI tinjau (%)
                <input type="number" className={css.input} min={0} max={99} value={bingoSettings.aiReview} onChange={e => setBingoSettings({ ...bingoSettings, aiReview: Number(e.target.value) || 0 })} />
              </label>
              <label className={css.field}>
                Maks kirim ulang
                <input type="number" className={css.input} min={1} max={10} value={bingoSettings.maxRetries} onChange={e => setBingoSettings({ ...bingoSettings, maxRetries: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <div>
              <button type="button" className={css.primaryBtn} disabled={busy} onClick={() => void send({ action: "bingo_settings", ...bingoSettings }, "Pengaturan Night Bingo disimpan.")}>
                Simpan pengaturan Bingo
              </button>
            </div>

            {editingCell && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>Kotak B{editingCell.row + 1}K{editingCell.col + 1}</h3>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Judul misi
                    <input className={css.input} maxLength={80} value={editingCell.title} onChange={e => setEditingCell({ ...editingCell, title: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Kategori
                    <select className={css.select} value={editingCell.category} onChange={e => setEditingCell({ ...editingCell, category: e.target.value as BingoCategory })}>
                      {(["Rides", "Arcade", "Landmark", "Chill"] as const).map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Poin
                    <input type="number" className={css.input} min={1} value={editingCell.points} onChange={e => setEditingCell({ ...editingCell, points: Number(e.target.value) || 0 })} />
                  </label>
                </div>
                <label className={css.field}>
                  Syarat bukti foto
                  <textarea className={css.textarea} maxLength={300} value={editingCell.description} onChange={e => setEditingCell({ ...editingCell, description: e.target.value })} />
                </label>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingCell.title.trim() || editingCell.points < 1} onClick={() => void saveCell(editingCell)}>Simpan kotak</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingCell(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <p className={css.cardSub}>{data.bingo.length} dari {BINGO_SIZE * BINGO_SIZE} kotak sudah terisi.</p>
          {data.bingo.length === 0 && (
            <Empty icon={<Grid3x3 size={28} aria-hidden />} title="Papan Bingo masih kosong">Isi tiap kotak dengan misi, kategori, poin, dan syarat bukti foto.</Empty>
          )}
          <div className={css.tableWrap}>
            <table className={css.table}>
              <thead><tr><th>Posisi</th><th>Kategori</th><th>Misi &amp; syarat</th><th className={css.num}>Poin</th><th>Aksi</th></tr></thead>
              <tbody>
                {Array.from({ length: BINGO_SIZE * BINGO_SIZE }, (_, index) => {
                  const row = Math.floor(index / BINGO_SIZE);
                  const col = index % BINGO_SIZE;
                  const c = data.bingo.find(cell => cell.row === row && cell.col === col);
                  return (
                    <tr key={`${row}-${col}`}>
                      <td>B{row + 1}K{col + 1}</td>
                      <td>{c ? <span className={css.pillNeutral}>{c.category}</span> : <span className={css.subText}>-</span>}</td>
                      <td>
                        {c ? <><div className={css.bold}>{c.title}</div><div className={css.subText}>{c.description}</div></> : <span className={css.subText}>Belum diisi</span>}
                      </td>
                      <td className={css.num}>{c ? c.points : "-"}</td>
                      <td>
                        <div className={css.actionRow}>
                          <button
                            type="button"
                            className={css.secondaryBtn}
                            disabled={busy}
                            onClick={() => setEditingCell(c ? { ...c, saved: true } : { row, col, category: "Landmark", title: "", description: "", points: 50, saved: false })}
                          >
                            {c ? <><Pencil size={14} aria-hidden /> Ubah</> : <><Plus size={14} aria-hidden /> Isi</>}
                          </button>
                          {c && <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Kosongkan kotak B${row + 1}K${col + 1}?`, `Misi "${c.title}" di kotak ini dihapus dari papan.`, "Kosongkan", { action: "bingo_cell_clear", row, col }, `Kotak B${row + 1}K${col + 1} dikosongkan.`)} aria-label={`Kosongkan B${row + 1}K${col + 1}`}><Trash2 size={14} aria-hidden /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
                <h2 className={css.cardTitle}>Wahana Jatim Park 1 ({data.rides.length})</h2>
                <p className={css.cardSub}>Foto, nama, tingkat, poin, syarat tinggi badan, aturan foto, dan kuota slot per kelompok.</p>
              </div>
              <button
                type="button"
                className={css.primaryBtn}
                disabled={busy}
                onClick={() => setEditingRide({ name: "", tier: "Seru", points: 100, heightReq: "", photoRule: "Foto kelompok terlihat papan nama wahana.", slotsPerGroup: 3, active: true, reserve: false, imageUrl: null })}
              >
                <Plus size={16} aria-hidden /> Tambah wahana
              </button>
            </div>

            {editingRide && (
              <div className={css.editPanel}>
                <h3 className={css.cardTitle}>{editingRide.id ? "Ubah wahana" : "Wahana baru"}</h3>
                <div className={css.actionRow}>
                  <Photo url={editingRide.imageUrl} alt={editingRide.name || "Pratinjau wahana"} large />
                  {photoPicker("ride", editingRide.id, url => setEditingRide(current => (current ? { ...current, imageUrl: url } : current)))}
                </div>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Nama wahana
                    <input className={css.input} maxLength={80} value={editingRide.name} onChange={e => setEditingRide({ ...editingRide, name: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Tingkat
                    <select className={css.select} value={editingRide.tier} onChange={e => setEditingRide({ ...editingRide, tier: e.target.value as RideTier })}>
                      {(["Ekstrem", "Adrenalin", "Seru", "Santai"] as const).map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Poin
                    <input type="number" className={css.input} min={1} value={editingRide.points} onChange={e => setEditingRide({ ...editingRide, points: Number(e.target.value) || 0 })} />
                  </label>
                  <label className={css.field}>
                    Syarat tinggi / usia
                    <input className={css.input} maxLength={80} value={editingRide.heightReq} onChange={e => setEditingRide({ ...editingRide, heightReq: e.target.value })} placeholder="Contoh: Min 120 cm" />
                  </label>
                  <label className={css.field}>
                    Slot per kelompok
                    <input type="number" className={css.input} min={1} max={10} value={editingRide.slotsPerGroup} onChange={e => setEditingRide({ ...editingRide, slotsPerGroup: Number(e.target.value) || 0 })} />
                  </label>
                </div>
                <label className={css.field}>
                  Aturan bukti foto
                  <textarea className={css.textarea} maxLength={300} value={editingRide.photoRule} onChange={e => setEditingRide({ ...editingRide, photoRule: e.target.value })} />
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
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingRide.name.trim() || editingRide.points < 1 || editingRide.slotsPerGroup < 1} onClick={() => void saveRide(editingRide)}>Simpan wahana</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingRide(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          {data.rides.length === 0 ? (
            <Empty icon={<FerrisWheel size={28} aria-hidden />} title="Belum ada wahana">Tambah wahana Jatim Park 1 beserta poin dan kuota slotnya.</Empty>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead><tr><th>Foto &amp; Wahana</th><th>Tingkat</th><th className={css.num}>Poin</th><th>Syarat</th><th>Slot</th><th>Aktif</th><th>Aksi</th></tr></thead>
                <tbody>
                  {data.rides.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div className={css.thumbCell}>
                          <Photo url={r.imageUrl} alt={r.name} />
                          <div>
                            <div className={css.bold}>{r.name}{r.reserve ? " (Cadangan)" : ""}</div>
                            <div className={css.subText}>{r.photoRule}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className={css.pillNeutral}>{r.tier}</span></td>
                      <td className={css.num}>{r.points}</td>
                      <td>{r.heightReq || "-"}</td>
                      <td>{r.slotsPerGroup}</td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Aktifkan ${r.name}`}
                          checked={r.active}
                          disabled={busy}
                          onChange={e => void send({ action: "ride_active", id: r.id, active: e.target.checked }, e.target.checked ? `${r.name} diaktifkan.` : `${r.name} dinonaktifkan.`)}
                        />
                      </td>
                      <td>
                        <div className={css.actionRow}>
                          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingRide({ ...r })}><Pencil size={14} aria-hidden /> Ubah</button>
                          <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus wahana ${r.name}?`, "Wahana dan fotonya hilang dari daftar Wahana JTP1.", "Hapus wahana", { action: "ride_delete", id: r.id }, `Wahana "${r.name}" dihapus.`)} aria-label={`Hapus ${r.name}`}><Trash2 size={14} aria-hidden /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "vote" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <h2 className={css.cardTitle}>Sesi Vote ({data.votes.length})</h2>
              <button
                type="button"
                className={css.primaryBtn}
                disabled={busy}
                onClick={() => setEditingVote({ title: "", durationMin: 5, status: "belum", options: data.groups.map(group => group.name).join(", ") })}
              >
                <Plus size={16} aria-hidden /> Tambah sesi vote
              </button>
            </div>
            {editingVote && (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Judul sesi vote
                    <input className={css.input} maxLength={80} value={editingVote.title} onChange={e => setEditingVote({ ...editingVote, title: e.target.value })} />
                  </label>
                  <label className={css.field}>
                    Durasi (menit)
                    <input type="number" className={css.input} min={1} max={60} value={editingVote.durationMin} onChange={e => setEditingVote({ ...editingVote, durationMin: Number(e.target.value) || 0 })} />
                  </label>
                  <label className={css.field}>
                    Status
                    <select className={css.select} value={editingVote.status} onChange={e => setEditingVote({ ...editingVote, status: e.target.value as GameStatus })}>
                      {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>
                <label className={css.field}>
                  Opsi / kandidat (pisahkan koma)
                  <textarea className={css.textarea} value={editingVote.options} onChange={e => setEditingVote({ ...editingVote, options: e.target.value })} />
                </label>
                {editingVote.id && <p className={css.subText}>Opsi yang dihapus ikut menghapus suara untuk opsi itu.</p>}
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingVote.title.trim() || editingVote.durationMin < 1} onClick={() => void saveVote(editingVote)}>Simpan sesi vote</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingVote(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          {data.votes.length === 0 ? (
            <Empty icon={<Vote size={28} aria-hidden />} title="Belum ada sesi vote">Tambah sesi vote dengan judul, durasi, dan opsinya.</Empty>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead><tr><th>Sesi Vote</th><th>Durasi</th><th>Status</th><th className={css.num}>Pemilih</th><th>Aksi</th></tr></thead>
                <tbody>
                  {data.votes.map(v => (
                    <tr key={v.id}>
                      <td>
                        <div className={css.bold}>{v.title}</div>
                        <div className={css.subText}>{v.options.join(", ") || "Belum ada opsi"}</div>
                      </td>
                      <td>{v.durationMin} menit</td>
                      <td><span className={v.status === "dibuka" ? css.pillOk : css.pillNeutral}>{STATUS_LABELS[v.status] ?? v.status}</span></td>
                      <td className={css.num}>{v.voters} / {data.totalVoters}</td>
                      <td>
                        <div className={css.actionRow}>
                          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingVote({ id: v.id, title: v.title, durationMin: v.durationMin, status: v.status, options: v.options.join(", ") })}><Pencil size={14} aria-hidden /> Ubah</button>
                          <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus sesi vote ${v.title}?`, "Sesi vote, opsinya, dan semua suara yang masuk ikut terhapus.", "Hapus sesi vote", { action: "vote_delete", id: v.id }, `Sesi vote "${v.title}" dihapus.`)} aria-label={`Hapus ${v.title}`}><Trash2 size={14} aria-hidden /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "wlm" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Poin WLM</h2>
            <p className={css.cardSub}>Rumus: poin pribadi + pembulatan ke atas (bonus kelompok ÷ jumlah anggota). Poin pribadi di bawah dibaca dari catatan poin peserta.</p>
            <p className={css.cardSub}>Bonus kelompok dari game belum dihitung di sini, dan pengiriman ke WLM belum tersambung. Sakelar tampilkan klasemen ada di <Link href={mainWamAdminPath.operations} className={css.noteLink}>Moderasi &amp; Acara</Link>.</p>
          </div>
          {data.wlm.length === 0 ? (
            <Empty icon={<Trophy size={28} aria-hidden />} title="Belum ada anggota kelompok">Poin muncul di sini setelah kelompok terisi.</Empty>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead><tr><th>Nama</th><th>Kelompok</th><th className={css.num}>Poin pribadi</th></tr></thead>
                <tbody>
                  {data.wlm.map(r => (
                    <tr key={r.employeeId}>
                      <td className={css.bold}>{r.name}</td>
                      <td>{r.group}</td>
                      <td className={css.num}>{r.personal.toLocaleString("id-ID")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className={css.actionRow}>
            <button type="button" className={css.primaryBtn} disabled>Kirim poin ke WLM</button>
            <span className={css.subText}>Belum tersambung ke WLM.</span>
          </div>
        </section>
      )}
      {confirmDialog}
    </div>
  );
}
