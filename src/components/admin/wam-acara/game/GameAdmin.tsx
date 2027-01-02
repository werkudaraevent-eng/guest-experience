"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { FerrisWheel, Grid3x3, ImageOff, ImagePlus, MapPin, MicVocal, Pencil, Plus, Shuffle, Trash2, Trophy } from "lucide-react";
import {
  BINGO_SIZE,
  sampleGameAdminData,
  type BattleStatus,
  type BingoCategory,
  type GameAction,
  type GameAdminData,
  type GameStatus,
  type RideTier,
} from "@/lib/main-wam/admin/game-data";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import { bingoSize } from "@/lib/main-wam/bingo";
import { cluesReady, playNote } from "@/lib/main-wam/gts-clue";
import type { GtsSpotCategory } from "@/lib/main-wam/admin/sample-admin-v2";
import { mainWamAdminApi, mainWamAdminPath, mainWamPath } from "@/lib/routes";
import { criteriaOf, KARAOKE_SCORE_MAX, KARAOKE_SCORES, type KaraokeCriteriaSet } from "@/lib/main-wam/karaoke";
import { criteriaProblem, DEFAULT_BOD_WEIGHT } from "@/lib/main-wam/penilaian";
import type { LayarGame } from "@/lib/main-wam/layar";
import { GtsBank } from "./GtsBank";
import { GtsPeople } from "./GtsPeople";
import { GtsPlay } from "./GtsPlay";
import { LayarCard } from "./LayarCard";
import { LockCard } from "./LockCard";
import css from "./game-admin.module.css";
import { Choice, CriteriaFields, SidesFields } from "./PenilaianEditor";
import { VoteTab } from "./VoteTab";

// Kuis live has its own page tab (tabs.ts, mainWamModuleTabs); it is not repeated here (24 Dec 2026).
type Tab = "kunci" | "gts" | "karaoke" | "bingo" | "olympics" | "wahana" | "vote" | "wlm";

/** A photo of Guess the Spot; the colleagues of Guess the Person have their own form (GtsPeople.tsx). */
type SpotDraft = { id?: string; name: string; category: GtsSpotCategory; distractors: string[]; active: boolean; imageUrl: string | null };
type RideDraft = {
  id?: string; name: string; tier: RideTier; points: number; heightReq: string; photoRule: string;
  slotsPerGroup: number; active: boolean; reserve: boolean; imageUrl: string | null; about: string;
};
type CellDraft = {
  id?: string; row: number; col: number; category: BingoCategory; title: string; description: string; points: number;
  placeName: string; about: string; imageUrl: string | null; saved: boolean;
};
type PhotoKind = "spot" | "ride" | "bingo";
type TurnDraft = { id?: string; place: number; groupId: string; status: BattleStatus };

const TABS: { key: Tab; label: string }[] = [
  { key: "kunci", label: "Kunci game" },
  { key: "gts", label: "Games on Board" },
  { key: "karaoke", label: "Werkudara Got Talent: Karaoke Night" },
  { key: "bingo", label: "BNS Bingo Thriller" },
  { key: "olympics", label: "Gelanggang Nusantara" },
  { key: "wahana", label: "Jatim Park Time Bank Race" },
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

function spotDraft(spot: GameAdminData["spots"][number]): SpotDraft {
  return { id: spot.id, name: spot.name, category: spot.category, active: spot.active, imageUrl: spot.imageUrl, distractors: [...spot.distractors, "", "", ""].slice(0, 3) };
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
  const [editingTurn, setEditingTurn] = useState<TurnDraft | null>(null);

  const groupName = (id: string | null) => data.groups.find(group => group.id === id)?.name ?? "-";
  const spotsById = new Map(data.spots.map(spot => [spot.id, spot]));
  const places = data.spots.filter(spot => spot.category !== "teman");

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

  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>, kind: PhotoKind, id: string | undefined, onUrl: (url: string | null) => void) {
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
      const list: { id: string; imageUrl: string | null }[] = kind === "spot" ? body.data.spots : kind === "ride" ? body.data.rides : body.data.bingo;
      onUrl(list.find(item => item.id === id)?.imageUrl ?? null);
      setNotice({ text: "Foto disimpan.", error: false });
    } catch {
      setNotice({ text: "Foto belum tersimpan. Periksa koneksi lalu coba lagi.", error: true });
    } finally {
      setBusy(false);
    }
  }

  function photoPicker(kind: PhotoKind, id: string | undefined, onUrl: (url: string | null) => void) {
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
      { action: "spot_save", id: draft.id, name: draft.name.trim(), category: draft.category, active: draft.active, distractors: draft.distractors.map(d => d.trim()).filter(Boolean) },
      draft.id ? `Spot "${draft.name}" diperbarui.` : `Spot "${draft.name}" ditambahkan. Sekarang tambahkan fotonya.`,
    );
    if (ok) setEditingSpot(null);
  }

  async function saveRide(draft: RideDraft) {
    const ok = await send({
      action: "ride_save", id: draft.id, name: draft.name, tier: draft.tier, points: draft.points, heightReq: draft.heightReq,
      photoRule: draft.photoRule, about: draft.about, slotsPerGroup: draft.slotsPerGroup, active: draft.active, reserve: draft.reserve,
    }, draft.id ? `Wahana "${draft.name}" diperbarui.` : `Wahana "${draft.name}" ditambahkan.`);
    if (ok) setEditingRide(null);
  }

  async function saveCell(draft: CellDraft) {
    const ok = await send(
      { action: "bingo_cell_save", row: draft.row, col: draft.col, category: draft.category, title: draft.title, description: draft.description, placeName: draft.placeName, about: draft.about, points: draft.points },
      `Kotak B${draft.row + 1}K${draft.col + 1} disimpan.`,
    );
    if (ok) setEditingCell(null);
  }

  async function saveTurn(draft: TurnDraft) {
    const ok = await send(
      { action: "karaoke_save", id: draft.id, place: draft.place, groupId: draft.groupId, status: draft.status },
      `Penampilan ${groupName(draft.groupId)} disimpan.`,
    );
    if (ok) setEditingTurn(null);
  }

  /** An order already there may have been handed to the kelompok, so a new one asks first. */
  async function drawOrder() {
    if (data.turns.length && !(await confirm({ title: "Acak urutan tampil?", body: "Semua kelompok mendapat urutan baru, dan urutan sekarang hilang. Peserta dan layar TV tidak melihat perubahannya.", confirmLabel: "Acak urutan" }))) return;
    await send({ action: "karaoke_shuffle" }, "Urutan tampil diacak dan tersimpan. Roda akan berhenti sesuai urutan ini.");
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

  /** The first kelompok not on the schedule yet, right after the last one. */
  const newTurn = (): TurnDraft => ({
    place: data.turns.length + 1, groupId: (data.groups.find(group => !data.turns.some(turn => turn.groupId === group.id)) ?? data.groups[0])?.id ?? "", status: "menunggu",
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

      {tab !== "wlm" && <LockCard testing={data.testing} locks={tab === "kunci" ? data.locks : data.locks.filter(lock => lock.game === TAB_LAYAR[tab])} preview={preview}
        onChange={locks => setData(current => ({ ...current, locks }))} onNotice={(text, error) => setNotice({ text, error })} />}

      {layar && <LayarCard key={layar.path} link={layar} busy={busy} onReplace={() => void replaceLinks()} />}

      {tab === "gts" && (
        <section className={css.wrap}>
          <GtsPeople
            data={data} preview={preview} busy={busy} send={send} onSaved={next => { setNotice(null); apply(next); }}
            onDelete={spot => void remove(`Hapus ${spot.name}?`, "Nama, foto, dan cluenya hilang dari Guess the Person.", "Hapus orang", { action: "spot_delete", id: spot.id }, `${spot.name} dihapus dari Guess the Person.`)}
          />
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Foto di Guess the Spot ({places.length})</h2>
                <p className={css.cardSub}>Tiap foto punya nama jawaban dan tiga pengecoh.</p>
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
                      {Object.entries(CATEGORY_LABELS).filter(([value]) => value !== "teman").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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

            {places.length === 0 ? (
              <Empty icon={<MapPin size={28} aria-hidden />} title="Belum ada spot">Tambah spot pertama: foto, nama jawaban, dan tiga pengecoh.</Empty>
            ) : (
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    <tr><th>Foto &amp; Jawaban</th><th>Kategori</th><th>Pengecoh</th><th>Status</th><th>Aksi</th></tr>
                  </thead>
                  <tbody>
                    {places.map(spot => (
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
                            <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingSpot(spotDraft(spot))}><Pencil size={14} aria-hidden /> Ubah</button>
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
            <h2 className={css.cardTitle}>Games on Board ({data.gtsSessions.length})</h2>
            <p className={css.cardSub}>Setiap game punya 5 slot. Soalnya diacak menurut kursi kereta, jadi teman sebangku mendapat soal lain di urutan yang sama. Game tutup sendiri saat kereta tiba menurut Perjalanan.</p>
            <div className={css.actionRow}>
              <label className={css.field}>
                Nama game baru
                <input className={css.input} value={newSession} maxLength={80} onChange={e => setNewSession(e.target.value)} placeholder="Contoh: Guess the Person" />
              </label>
              <button
                type="button"
                className={css.primaryBtn}
                disabled={busy || !newSession.trim()}
                onClick={async () => { if (await send({ action: "gts_session_add", title: newSession.trim() }, `Game "${newSession.trim()}" ditambahkan.`)) setNewSession(""); }}
              >
                <Plus size={16} aria-hidden /> Tambah game
              </button>
            </div>
          </div>

          {data.gtsSessions.length === 0 && (
            <Empty icon={<MapPin size={28} aria-hidden />} title="Belum ada game">Agenda memuat Guess the Spot dan Guess the Person di kereta. Tambahkan keduanya di atas.</Empty>
          )}

          {data.gtsSessions.map(s => {
            const person = s.levels.some(l => l.spotId && spotsById.get(l.spotId)?.category === "teman");
            const lineup = <>
              {person && <p className={css.cardSub}>Jumlah slot yang terisi menentukan berapa orang yang ditebak tiap peserta. Yang belum punya clue tidak dimainkan.</p>}
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    {person ? <tr><th>Slot</th><th>Orang</th></tr> : <tr><th>Slot</th><th>Kisi</th><th>Spot</th><th>Target (detik)</th><th className={css.num}>Poin cepat</th></tr>}
                  </thead>
                  <tbody>
                    {s.levels.map(l => {
                      const slot = (patch: Partial<{ grid: number; targetSec: number; spotId: string | null }>) =>
                        void send({ action: "gts_slot_save", sessionId: s.id, level: l.level, grid: l.grid, targetSec: l.targetSec, spotId: l.spotId, ...patch }, `Slot ${l.label} di ${s.title} disimpan.`);
                      const chosen = l.spotId ? spotsById.get(l.spotId) : undefined;
                      return (
                        <tr key={l.level}>
                          <td className={css.bold}>{person ? `Orang ${l.level}` : l.label}</td>
                          {!person && <td>
                            <select className={css.select} aria-label={`Kisi ${s.title} ${l.label}`} value={l.grid} disabled={busy} onChange={e => slot({ grid: Number(e.target.value) })}>
                              {[2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}×{n}</option>)}
                            </select>
                          </td>}
                          <td>
                            <select className={css.select} aria-label={`Spot ${s.title} ${l.label}`} value={l.spotId ?? ""} disabled={busy} onChange={e => slot({ spotId: e.target.value || null })}>
                              <option value="">Belum dipilih</option>
                              {(person ? data.spots.filter(sp => sp.category === "teman") : data.spots).map(sp => <option key={sp.id} value={sp.id}>{sp.name}{person ? "" : ` (${CATEGORY_LABELS[sp.category] ?? sp.category})`}{sp.active ? "" : " · nonaktif"}</option>)}
                            </select>
                            {chosen && chosen.category !== "teman" && !chosen.imageUrl && <div className={css.subText}>Spot ini belum punya foto.</div>}
                            {chosen?.category === "teman" && !cluesReady(chosen.clues) && <div className={css.subText}>Belum punya clue.</div>}
                          </td>
                          {!person && <td>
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
                          </td>}
                          {!person && <td className={css.num}>{l.pointsFast}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <GtsBank session={s} spots={data.spots} ready={data.bank} busy={busy} send={send} />
            </>;
            return (
            <div key={s.id} className={css.card}>
              <div className={css.cardHead}>
                <div className={css.wrapRow}>
                  <h3 className={css.cardTitle}>{s.title}</h3>
                  <label className={css.field}>Ubah nama<input
                    key={`${s.id}-${s.title}`} className={css.input} defaultValue={s.title} maxLength={80} disabled={busy} aria-label={`Ubah nama ${s.title}`}
                    onBlur={e => { const title = e.target.value.trim(); if (title && title !== s.title) void send({ action: "gts_session_rename", id: s.id, title }, `Nama game menjadi "${title}".`); }}
                  /></label>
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
                  <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus game ${s.title}?`, "Game dan kelima slotnya ikut terhapus.", "Hapus game", { action: "gts_session_delete", id: s.id }, `Game "${s.title}" dihapus.`)} aria-label={`Hapus ${s.title}`}><Trash2 size={14} aria-hidden /></button>
                </div>
              </div>
              <GtsPlay key={`${s.note}-${s.autoOpenAt}`} session={s} person={person} fallback={playNote("", person)} ready={data.bank} busy={busy} send={send} />
              {person ? <details className={css.more}><summary>Berapa orang yang ditebak, dan siapa saja di game ini</summary><div className={css.wrap}>{lineup}</div></details> : lineup}
            </div>
            );
          })}
        </section>
      )}

      {tab === "karaoke" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <div className={css.cardHead}>
              <div>
                <h2 className={css.cardTitle}>Werkudara Got Talent: Karaoke Night</h2>
                <p className={css.cardSub}>
                  Kelompok tampil bergiliran menurut urutan di bawah dan langsung dinilai. Kendali saat acara memakai <Link href={mainWamPath.gameControl("karaoke")} className={css.noteLink}>Ruang kontrol HP panitia</Link>.
                </p>
              </div>
              <button type="button" className={css.primaryBtn} disabled={busy || !data.groups.length} onClick={() => setEditingTurn(newTurn())}>
                <Plus size={16} aria-hidden /> Tambah penampilan
              </button>
            </div>
            <label className={css.checkRow}>
              <input type="checkbox" checked={karaoke.includeStandings} onChange={e => setKaraoke({ ...karaoke, includeStandings: e.target.checked })} />
              Ikut Klasemen WAM
            </label>
            <Choice label="Siapa yang menilai" value={karaoke.bodWeight === null ? "setara" : "bobot"} onChange={value => setKaraoke({ ...karaoke, bodWeight: value === "setara" ? null : DEFAULT_BOD_WEIGHT })} options={[
              { value: "bobot", title: "Atur persen juri dan peserta", text: "Misalnya juri BOD 60% dan peserta 40%." },
              { value: "setara", title: "Semua suara setara", text: "Satu orang satu suara, juri BOD dan peserta sama besar." },
            ]} />
            {karaoke.bodWeight !== null && <SidesFields bodWeight={karaoke.bodWeight} onChange={bodWeight => setKaraoke({ ...karaoke, bodWeight })} />}
            {data.flexible ? (
              <>
                {[
                  { round: 1, title: `Kriteria putaran pertama, masing-masing 1 sampai ${KARAOKE_SCORE_MAX}`, text: "Juri BOD dan peserta menilai kriteria yang sama. Hasilnya menjadi podium dan poin." },
                  { round: 2, title: "Kriteria putaran kedua", text: "Nilai tertinggi menjadi Penampilan Favorit. Tidak masuk podium dan poin." },
                ].map(({ round, title, text }) => {
                  const { list, even } = criteriaOf(karaoke.criteria, round);
                  const save = (next: KaraokeCriteriaSet) => setKaraoke({ ...karaoke, criteria: round > 1 ? { ...karaoke.criteria, second: next } : { ...karaoke.criteria, ...next } });
                  return (
                    <section key={round} className={css.wrap} aria-label={title}>
                      <h3 className={css.cardTitle}>{title}</h3>
                      <p className={css.subText}>{text}</p>
                      <CriteriaFields list={list} even={even} min={1} canAdd={list.length < KARAOKE_SCORES.length}
                        newId={() => KARAOKE_SCORES.find(id => !list.some(item => item.id === id)) ?? KARAOKE_SCORES[0]} onChange={save} />
                    </section>
                  );
                })}
              </>
            ) : <p className={css.subText}>Kriteria dan persennya bisa diubah sesudah pembaruan sistem (migrasi 202612260021).</p>}
            <div className={css.actionRow}>
              <button type="button" className={css.secondaryBtn} disabled={busy || [1, 2].some(round => criteriaProblem(criteriaOf(karaoke.criteria, round)))} onClick={() => void send({ action: "karaoke_state", ...karaoke }, "Pengaturan Karaoke disimpan.")}>Simpan pengaturan</button>
            </div>

            {editingTurn && (
              <div className={css.editPanel}>
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Urutan tampil
                    <select className={css.select} value={editingTurn.place} onChange={e => setEditingTurn({ ...editingTurn, place: Number(e.target.value) })}>
                      {Array.from({ length: data.turns.length + (editingTurn.id ? 0 : 1) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Kelompok
                    <select className={css.select} value={editingTurn.groupId} onChange={e => setEditingTurn({ ...editingTurn, groupId: e.target.value })}>
                      {data.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                  </label>
                  <label className={css.field}>
                    Status
                    <select className={css.select} value={editingTurn.status} onChange={e => setEditingTurn({ ...editingTurn, status: e.target.value as BattleStatus })}>
                      {Object.entries(BATTLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingTurn.groupId} onClick={() => void saveTurn(editingTurn)}>Simpan penampilan</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingTurn(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <div className={css.cardHead}>
            <div>
              <h3 className={css.cardTitle}>Urutan tampil</h3>
              <p className={css.cardSub}>{data.orderTold ? "Urutan sudah diumumkan lewat roda, jadi tidak bisa diacak lagi. Satu kelompok masih bisa dipindah lewat Ubah." : "Urutan ini tetap sampai kamu mengubahnya, dan hanya panitia yang melihatnya. Roda di layar TV berhenti sesuai urutan ini, lalu HP peserta menyusul."}</p>
            </div>
            {!data.orderTold && <button type="button" className={css.secondaryBtn} disabled={busy || data.groups.length < 2} onClick={() => void drawOrder()}><Shuffle size={16} aria-hidden /> Acak urutan</button>}
          </div>
          {data.turns.length === 0 ? (
            <Empty icon={<MicVocal size={28} aria-hidden />} title="Belum ada urutan tampil">Tekan Acak urutan untuk semua kelompok sekaligus, atau tambah kelompok satu per satu.</Empty>
          ) : (
            <div className={css.tableWrap}>
              <table className={css.table}>
                <thead><tr><th>Urutan</th><th>Kelompok</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {data.turns.map((turn, i) => (
                    <tr key={turn.id}>
                      <td>{i + 1}</td>
                      <td className={css.bold}>{groupName(turn.groupId)}</td>
                      <td><span className={css.pillNeutral}>{BATTLE_LABELS[turn.status] ?? turn.status}</span></td>
                      <td>
                        <div className={css.actionRow}>
                          <button type="button" className={css.secondaryBtn} disabled={busy} onClick={() => setEditingTurn({ id: turn.id, place: i + 1, groupId: turn.groupId ?? "", status: turn.status })}><Pencil size={14} aria-hidden /> Ubah</button>
                          <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus penampilan ${groupName(turn.groupId)}?`, `Penampilan urutan ${i + 1} hilang dari daftar.`, "Hapus penampilan", { action: "karaoke_delete", id: turn.id }, "Penampilan dihapus.")} aria-label={`Hapus ${groupName(turn.groupId)}`}><Trash2 size={14} aria-hidden /></button>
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
            <h2 className={css.cardTitle}>BNS Bingo Thriller · Batu Night Spectacular</h2>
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
              <button type="button" className={css.primaryBtn} disabled={busy} onClick={() => void send({ action: "bingo_settings", ...bingoSettings }, "Pengaturan BNS Bingo Thriller disimpan.")}>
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
                <div className={css.formGrid}>
                  <label className={css.field}>
                    Tempat di BNS (kosongkan bila bebas)
                    <input className={css.input} maxLength={80} value={editingCell.placeName} onChange={e => setEditingCell({ ...editingCell, placeName: e.target.value })} placeholder="Contoh: Lampion Garden" />
                  </label>
                  <label className={css.field}>
                    Keterangan tempat
                    <input className={css.input} maxLength={200} value={editingCell.about} onChange={e => setEditingCell({ ...editingCell, about: e.target.value })} />
                  </label>
                </div>
                {editingCell.placeName.trim() && (
                  <div className={css.actionRow}>
                    <Photo url={editingCell.imageUrl} alt={editingCell.placeName} large />
                    {photoPicker("bingo", editingCell.id, url => setEditingCell(current => (current ? { ...current, imageUrl: url } : current)))}
                  </div>
                )}
                <div className={css.actionRow}>
                  <button type="button" className={css.primaryBtn} disabled={busy || !editingCell.title.trim() || editingCell.points < 1} onClick={() => void saveCell(editingCell)}>Simpan kotak</button>
                  <button type="button" className={css.secondaryBtn} onClick={() => setEditingCell(null)}>Batal</button>
                </div>
              </div>
            )}
          </div>
          <p className={css.cardSub}>{data.bingo.length} dari {BINGO_SIZE * BINGO_SIZE} kotak sudah terisi.</p>
          {data.bingo.length > 0 && <p className={css.cardSub}>{bingoSize(data.bingo) === 3 ? "Peserta melihat papan 3 kali 3." : "Untuk papan 3 kali 3, kosongkan baris 4 dan kolom 4."}</p>}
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
                            onClick={() => setEditingCell(c ? { ...c, saved: true } : { row, col, category: "Landmark", title: "", description: "", points: 50, placeName: "", about: "", imageUrl: null, saved: false })}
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
                <h2 className={css.cardTitle}>Jatim Park Time Bank Race ({data.rides.length})</h2>
                <p className={css.cardSub}>Foto, nama, tingkat, poin, syarat tinggi badan, aturan foto, dan kuota slot per kelompok.</p>
              </div>
              <button
                type="button"
                className={css.primaryBtn}
                disabled={busy}
                onClick={() => setEditingRide({ name: "", tier: "Seru", points: 100, heightReq: "", photoRule: "Foto kelompok terlihat papan nama wahana.", slotsPerGroup: 3, active: true, reserve: false, imageUrl: null, about: "" })}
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
                  Keterangan wahana
                  <input className={css.input} maxLength={200} value={editingRide.about} onChange={e => setEditingRide({ ...editingRide, about: e.target.value })} />
                </label>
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
                          <button type="button" className={css.dangerBtn} disabled={busy} onClick={() => void remove(`Hapus wahana ${r.name}?`, "Wahana dan fotonya hilang dari daftar Jatim Park Time Bank Race.", "Hapus wahana", { action: "ride_delete", id: r.id }, `Wahana "${r.name}" dihapus.`)} aria-label={`Hapus ${r.name}`}><Trash2 size={14} aria-hidden /></button>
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

      {tab === "olympics" && (
        <section className={css.wrap}>
          <div className={css.card}>
            <h2 className={css.cardTitle}>Gelanggang Nusantara</h2>
            <p className={css.cardSub}>
              Badminton, basket, dan estafet renang. Pilih pemenang tiap pertandingan, dengan atau tanpa skor, di <Link href={mainWamPath.gameControl("olympics")} className={css.noteLink}>Hasil pertandingan</Link>. Juara cabang dan tabel medali terisi sendiri, dan peserta bisa membuka hasil tiap pertandingan. Halaman itu dibuka dengan akun WAM yang berperan Panitia.
            </p>
          </div>
        </section>
      )}

      {tab === "vote" && <VoteTab data={data} busy={busy} send={send} remove={remove} />}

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
