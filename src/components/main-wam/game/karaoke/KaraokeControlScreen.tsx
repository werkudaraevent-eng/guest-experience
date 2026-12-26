"use client";

import { useState } from "react";
import { Pencil, Plus, Shuffle, Trash2, TriangleAlert } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import {
  activeTurn,
  applyKaraokeStep,
  KaraokeRefusal,
  nextTurnTime,
  stepOf,
  upcomingTurn,
  type KaraokeControlInput,
  type KaraokeScreenMode,
  type KaraokeTurn,
  type KaraokeView,
} from "@/lib/main-wam/karaoke";
import { mainWamApi } from "@/lib/routes";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

/**
 * Ruang kontrol panitia Karaoke Battle (satu halaman HP), dari data tersimpan
 * (src/lib/server/main-wam/karaoke.ts): pratinjau layar besar 16:9 gelap, segmen Tampilkan di layar,
 * Acak urutan, kartu kelompok yang tampil dengan satu tombol besar berurutan (buka penilaian, tutup,
 * siapkan kelompok berikutnya), dan urutan tampil. Tiap langkah dikirim ke server; Mode demo tanpa
 * jadwal tersimpan menjalankan langkah yang sama di HP saja.
 */
export function KaraokeControlScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView] = useKaraokeView(mainWamApi.karaokeControl, initial);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [editItem, setEditItem] = useState<KaraokeTurn | null>(null);
  const [editGroup, setEditGroup] = useState("");
  const [editTime, setEditTime] = useState("");
  const [formError, setFormError] = useState("");
  const toast = useToast();

  const turns = view.turns;
  const groupNames = view.groups.map(g => g.name);
  const screenMode = view.live.screenMode;
  const active = activeTurn(turns, view.live);
  const next = upcomingTurn(turns, active?.id ?? null);
  const step = stepOf(active, view.live);
  const started = turns.some(t => t.status !== "menunggu");
  const { audience, audienceTotal, bod: bodVotes, bodTotal } = view.counts;

  /** One step: on the server, or on this phone for Mode demo's sample. True when it went through. */
  async function run(input: KaraokeControlInput, done?: string): Promise<boolean> {
    if (view.demo) {
      try {
        const next = applyKaraokeStep(view, input, { groups: view.groups, newId: () => `krk-${Date.now()}` });
        setView({ ...view, ...next });
      } catch (error) {
        toast.show({ text: error instanceof KaraokeRefusal ? error.message : "Langkah belum dapat dijalankan.", tone: "error" });
        return false;
      }
      if (done) toast.show({ text: done, tone: "success" });
      return true;
    }
    if (busy) return false;
    setBusy(true);
    try {
      const { data } = await praWamRequest<KaraokeView>(mainWamApi.karaokeControl, { method: "POST", json: input });
      setView(data);
      if (done) toast.show({ text: done, tone: "success" });
      return true;
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function triggerShuffle() {
    if (started || shuffling) return;
    setShuffling(true);
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = new Promise(resolve => window.setTimeout(resolve, reduced ? 0 : 900));
    const [ok] = await Promise.all([run({ action: "shuffle" }), wait]);
    setShuffling(false);
    if (ok) toast.show({ text: "Urutan tampil diacak", tone: "success" });
  }

  function advance() {
    if (step === "idle") void run({ action: "vote_open" });
    else if (step === "vote") void run({ action: "finish" });
    else void run({ action: "next" });
  }

  function openEdit(turn: KaraokeTurn | null) {
    const free = view.groups.find(g => !turns.some(t => t.groupId === g.id)) ?? view.groups[0];
    const item = turn ?? { id: "", order: turns.length + 1, time: nextTurnTime(turns), status: "menunggu" as const, groupId: free?.id ?? null, group: free?.name ?? "" };
    setEditItem(item);
    setEditGroup(item.group);
    setEditTime(item.time);
    setFormError("");
  }

  async function saveEdit() {
    if (!editItem) return;
    const groupId = view.groups.find(g => g.name.toLowerCase() === editGroup.trim().toLowerCase())?.id;
    if (!groupId) {
      setFormError(`Tulis nama kelompok seperti di daftar: ${groupNames.join(", ")}.`);
      return;
    }
    const time = editTime.trim() || editItem.time;
    if (!/^([01]\d|2[0-3])[.:][0-5]\d$/.test(time)) {
      setFormError("Tulis jam seperti 19.30.");
      return;
    }
    const ok = await run({ action: "turn_save", ...(editItem.id ? { id: editItem.id } : {}), groupId, time }, editItem.id ? "Jadwal tampil diperbarui" : "Kelompok ditambahkan");
    if (ok) setEditItem(null);
  }

  async function removeTurn(id: string) {
    const ok = await run({ action: "turn_delete", id }, "Penampilan dihapus");
    if (ok) setEditItem(null);
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        {/* 1. Pratinjau layar besar 16:9 gelap */}
        <section className={css.stage16x9} aria-label="Pratinjau layar besar Karaoke Battle">
          {shuffling ? (
            <>
              <span className={css.kickerDark}>MENGACAK URUTAN</span>
              <p className={css.stageBig}>Siapa tampil dulu?</p>
            </>
          ) : screenMode === "tim" ? (
            <>
              <span className={css.kickerDark}>SIAPA TAMPIL DULU?</span>
              <div className={css.rowWrap} style={{ justifyContent: "center" }}>
                {groupNames.map(name => <Pill key={name} tone="onmedia">{name}</Pill>)}
              </div>
            </>
          ) : screenMode === "jadwal" ? (
            <>
              <span className={css.kickerDark}>URUTAN TAMPIL</span>
              <div className={css.stageList}>{turns.map(t => <p key={t.id} className={css.bodyDark}>{t.time} · {t.group}</p>)}</div>
            </>
          ) : screenMode === "tampil" ? (
            <>
              <span className={css.kickerDark}>GILIRAN TAMPIL</span>
              <p className={css.stageBig}>{active?.group}</p>
              {active && <p className={css.bodyDark}>Penampilan {active.order} dari {turns.length}</p>}
            </>
          ) : screenMode === "vote" ? (
            <>
              <span className={css.kickerDark}>NILAI {active?.group.toUpperCase()}</span>
              <p className={css.stageVotes}>{audience} / {audienceTotal}</p>
              <p className={css.bodyDark}>penonton sudah menilai · BOD {bodVotes} / {bodTotal}</p>
              <div className={css.stageBar}><div className={css.stageBarFill} style={{ width: `${audienceTotal ? Math.min(100, (audience / audienceTotal) * 100) : 0}%` }} /></div>
              <p className={css.bodyDark}>Buka aplikasi WAM untuk menilai</p>
            </>
          ) : screenMode === "selesai" ? (
            <>
              <span className={css.kickerDark}>SUDAH TAMPIL</span>
              <p className={css.stageBig}>{active?.group}, terima kasih</p>
            </>
          ) : (
            <p className={css.stageBig}>Karaoke Battle</p>
          )}
        </section>

        {/* 2. Tampilkan di layar */}
        <section className={css.card}>
          <p className={css.kicker}>TAMPILKAN DI LAYAR</p>
          <Segmented<KaraokeScreenMode>
            label="Mode layar besar"
            value={screenMode}
            onChange={mode => void run({ action: "screen", mode })}
            options={[
              { value: "tim", label: "Tim" },
              { value: "jadwal", label: "Jadwal" },
              { value: "tampil", label: "Tampil" },
              { value: "vote", label: "Nilai", disabled: step !== "vote" },
              { value: "selesai", label: "Selesai" },
              { value: "jeda", label: "Jeda" },
            ]}
          />
        </section>

        {/* 3. Acak urutan */}
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Acak urutan</h2>
            <Pill tone={started ? "neutral" : "success"}>{started ? "Terkunci" : "Siap"}</Pill>
          </div>
          <Button block variant="secondary" icon={<Shuffle />} disabled={started || shuffling || busy} onClick={triggerShuffle}>
            {started ? "Terkunci setelah penilaian pertama" : "Acak urutan"}
          </Button>
        </section>

        {/* 4. Kelompok yang tampil */}
        {active && (
          <section className={css.card}>
            <div className={css.row}>
              <div>
                <p className={css.kicker}>PENAMPILAN {active.order} DARI {turns.length} · {active.time}</p>
                <h2 className={css.heading}>{active.group}</h2>
              </div>
              <Pill tone={step === "vote" ? "active" : "neutral"}>{step === "idle" ? "Siap" : step === "vote" ? "Sedang dinilai" : "Selesai"}</Pill>
            </div>
            <p className={css.body}>Penonton {audience}/{audienceTotal} · BOD {bodVotes}/{bodTotal}</p>
            {step === "vote" && bodVotes < bodTotal && (
              <Banner tone="warning" icon={<TriangleAlert />}>Penilaian BOD belum lengkap ({bodVotes} dari {bodTotal}).</Banner>
            )}
            {step === "done" && !next
              ? <p className={css.body}>Semua kelompok sudah tampil dan dinilai.</p>
              : <Button block disabled={busy} onClick={advance}>{step === "idle" ? `Buka penilaian ${active.group}` : step === "vote" ? "Tutup penilaian" : `Siapkan ${next?.group}`}</Button>}
            {step === "vote" && (
              <Button block variant="text" disabled={busy} onClick={() => void run({ action: "pause" })}>Jeda penilaian</Button>
            )}
          </section>
        )}

        {/* 5. Urutan tampil */}
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Urutan tampil</h2>
            <Button size="m" variant="secondary" icon={<Plus />} disabled={!view.groups.length} onClick={() => openEdit(null)}>Tambah</Button>
          </div>
          {turns.map(t => (
            <div key={t.id} className={css.row}>
              <p className={css.body}><b>{t.time}</b> · {t.group}</p>
              <div className={css.rowWrap}>
                <Pill tone={t.status === "berlangsung" ? "active" : t.status === "selesai" ? "success" : "neutral"}>
                  {t.status === "berlangsung" ? "Sedang tampil" : t.status === "selesai" ? "Selesai" : "Menunggu"}
                </Pill>
                {t.status === "menunggu" && (
                  <Button size="m" variant="text" icon={<Pencil />} onClick={() => openEdit(t)}>Ubah</Button>
                )}
              </div>
            </div>
          ))}
        </section>

        {!view.demo && !view.migrated && <Banner tone="warning">Karaoke Battle menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        <Sheet open={!!editItem} onClose={() => setEditItem(null)} title={editItem?.id ? "Ubah penampilan" : "Tambah penampilan"}>
          {editItem && (
            <div className={css.stack}>
              {formError && <Banner tone="error">{formError}</Banner>}
              <TextField label="Kelompok" value={editGroup} onChange={e => setEditGroup(e.target.value)} />
              <TextField label="Jam tampil" value={editTime} onChange={e => setEditTime(e.target.value)} />
              <Button block disabled={busy} onClick={saveEdit}>Simpan perubahan</Button>
              {editItem.id && <Button block variant="danger-outline" icon={<Trash2 />} disabled={busy} onClick={() => removeTurn(editItem.id)}>Hapus penampilan</Button>}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
