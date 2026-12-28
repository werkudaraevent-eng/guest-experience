"use client";

import { useState } from "react";
import { Pencil, Plus, Shuffle, Trash2 } from "lucide-react";
import { Fold } from "@/components/main-wam/panitia/Fold";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, ConfirmDialog, FilterChip, IconButton, Pill, ProgressBar, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import {
  activeTurn,
  applyKaraokeStep,
  isOrderLocked,
  KaraokeRefusal,
  nextTurnTime,
  ORDER_LOCKED,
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

const MODES: { value: KaraokeScreenMode; label: string }[] = [
  { value: "tim", label: "Semua kelompok" }, { value: "jadwal", label: "Urutan tampil" }, { value: "tampil", label: "Yang sedang tampil" },
  { value: "vote", label: "Ajakan menilai" }, { value: "selesai", label: "Terima kasih" }, { value: "jeda", label: "Judul acara" },
];

/**
 * Ruang kontrol Karaoke Battle, for one hand on location, from the saved data (src/lib/server/main-wam/karaoke.ts):
 * the kelompok in front with its counts, the next step as the one main button at the bottom (buka penilaian, tutup,
 * panggil kelompok berikutnya) with a line on when to press it, and the order, where any waiting kelompok can be
 * called first. "Acak urutan" is always in sight there and turns the order on the stage screen (owner, 28 Dec 2026).
 * Editing the order and what the TV shows (it follows the steps by itself) stay closed until needed.
 * Closing asks first: a kelompok closed cannot be scored again. Mode demo without a saved schedule runs the same
 * steps on the phone only.
 */
export function KaraokeControlScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView, stale] = useKaraokeView(mainWamApi.karaokeControl, initial);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [editItem, setEditItem] = useState<KaraokeTurn | null>(null);
  const [editGroup, setEditGroup] = useState("");
  const [editTime, setEditTime] = useState("");
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [formError, setFormError] = useState("");
  const toast = useToast();

  const turns = view.turns;
  const groupNames = view.groups.map(g => g.name);
  const screenMode = view.live.screenMode;
  const active = activeTurn(turns, view.live);
  const next = upcomingTurn(turns, active?.id ?? null);
  const step = stepOf(active, view.live);
  const locked = view.demo ? isOrderLocked(view, false) : !!view.orderLocked;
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
    setAsking(false);
    if (locked || shuffling) return;
    setShuffling(true);
    const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const wait = new Promise(resolve => window.setTimeout(resolve, reduced ? 0 : 900));
    const [ok] = await Promise.all([run({ action: "shuffle" }), wait]);
    setShuffling(false);
    if (ok) toast.show({ text: "Urutan baru berputar di layar panggung", tone: "success" });
  }

  function openEdit(turn: KaraokeTurn | null) {
    const free = view.groups.find(g => !turns.some(t => t.groupId === g.id)) ?? view.groups[0];
    const item = turn ?? { id: "", order: turns.length + 1, time: nextTurnTime(turns), status: "menunggu" as const, groupId: free?.id ?? null, group: free?.name ?? "" };
    setEditItem(item);
    setEditGroup(item.groupId ?? "");
    setEditTime(item.time);
    setFormError("");
  }

  async function saveEdit() {
    if (!editItem) return;
    const groupId = editGroup;
    if (!groupId) {
      setFormError("Pilih kelompoknya dulu.");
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

  const main = (label: string, onClick: () => void, variant: "primary" | "secondary" = "primary") => <Button block variant={variant} disabled={busy} onClick={onClick}>{label}</Button>;
  const paused = step === "idle" && active?.status === "berlangsung";
  const canArrange = arranging || !turns.length;
  /** When to press the button below. */
  const hint = step === "vote" ? "Tunggu sampai penonton dan juri selesai menilai, lalu tutup penilaian."
    : step === "done" ? (next ? `Panggil ${next.group} ke panggung.` : "Semua kelompok sudah tampil dan dinilai.")
      : paused ? "Penilaian sedang dijeda. Lanjutkan kalau sudah siap." : "Tunggu penampilannya selesai, lalu buka penilaian.";

  return <>
    <ScreenContent>
      <div className={css.stack}>
        {stale && <Banner tone="offline" title="Sambungan terputus">Angka di layar ini mungkin belum yang terbaru.</Banner>}
        {!view.demo && !view.migrated && <Banner tone="warning">Karaoke Battle menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        {active ? (
          <section className={css.card} aria-label="Kelompok yang tampil">
            <div className={css.row}>
              <p className={css.body}>Penampilan {active.order} dari {turns.length} · {active.time}</p>
              <Pill tone={step === "vote" ? "success" : "neutral"} dot={step === "vote"}>{step === "vote" ? "Sedang dinilai" : step === "done" ? "Selesai" : paused ? "Dijeda" : "Belum dinilai"}</Pill>
            </div>
            <h2 className={css.title}>{active.group}</h2>
            {(step !== "idle" || paused) && <>
              <ProgressBar labelSize="subtitle" label="Penonton" valueText={`${audience} dari ${audienceTotal}`} value={audience} max={Math.max(1, audienceTotal)} />
              {bodTotal > 0 && <ProgressBar labelSize="subtitle" label="Juri BOD" valueText={`${bodVotes} dari ${bodTotal}`} value={bodVotes} max={bodTotal} />}
            </>}
            <p className={css.body}>{hint}</p>
          </section>
        ) : (
          <section className={css.card}><h2 className={css.heading}>Belum ada jadwal tampil</h2><p className={css.body}>Tambah kelompok, atau acak urutannya sekaligus.</p></section>
        )}

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Urutan tampil</h2>
            {turns.length > 0 && <Button size="m" variant="text" onClick={() => setArranging(value => !value)}>{arranging ? "Selesai" : "Ubah"}</Button>}
          </div>
          <Button block variant="secondary" icon={<Shuffle />} disabled={locked || shuffling || busy || view.groups.length < 2} onClick={() => setAsking(true)}>{shuffling ? "Mengacak urutan" : "Acak urutan"}</Button>
          {locked && <p className={css.body}>{ORDER_LOCKED}</p>}
          {turns.length > 0 && (
            <ul className={css.turnList}>
              {turns.map(t => (
                <li key={t.id} className={css.turnRow}>
                  <span className={css.turnName}>{t.group}<span className={css.turnTime}>{t.time}</span></span>
                  {t.id === active?.id && t.status !== "menunggu" || t.status === "selesai" ? (
                    <Pill tone={t.status === "selesai" ? "neutral" : "success"}>{t.status === "selesai" ? "Selesai" : paused ? "Dijeda" : "Dinilai"}</Pill>
                  ) : (
                    canArrange ? <IconButton icon={<Pencil />} label={`Ubah ${t.group}`} disabled={busy || t.status !== "menunggu"} onClick={() => openEdit(t)} />
                      : t.id === active?.id ? <Pill tone="success">Giliran ini</Pill>
                        : <Button size="m" variant="secondary" disabled={busy || step === "vote"} aria-label={`Panggil ${t.group} dulu`} onClick={() => void run({ action: "next", id: t.id })}>Panggil dulu</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canArrange && <div>
            <Button block size="m" variant="secondary" icon={<Plus />} disabled={!view.groups.length || busy} onClick={() => openEdit(null)}>Tambah kelompok</Button>
          </div>}
        </section>

        <Fold title="Layar TV">
          <p className={css.body}>Layar TV mengikuti tombol di bawah dengan sendirinya. Ganti di sini hanya kalau perlu.</p>
          <div className={css.rowWrap} role="group" aria-label="Yang tampil di layar TV">
            {MODES.map(({ value, label }) => (
              <FilterChip key={value} selected={screenMode === value} disabled={busy || (value === "vote" && step !== "vote")} onClick={() => void run({ action: "screen", mode: value })}>{label}</FilterChip>
            ))}
          </div>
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
                <p className={css.stageVotes}>{audience + bodVotes} / {audienceTotal + bodTotal}</p>
                <p className={css.bodyDark}>titik menyala, satu untuk tiap orang yang sudah menilai</p>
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
        </Fold>
      </div>
    </ScreenContent>

    {active && !(step === "done" && !next) && (
      <ActionBar className={css.bar} row={step === "vote"}>
        {step === "vote" ? <>
          {main("Jeda", () => void run({ action: "pause" }), "secondary")}
          {main("Tutup penilaian", () => setClosing(true))}
        </> : step === "idle" ? main(`${paused ? "Lanjutkan" : "Buka"} penilaian ${active.group}`, () => void run({ action: "vote_open" }))
          : main(`Panggil ${next?.group}`, () => void run({ action: "next" }))}
      </ActionBar>
    )}

    <ConfirmDialog open={closing && step === "vote"} title={`Tutup penilaian ${active?.group ?? ""}?`} confirmLabel="Tutup penilaian" onCancel={() => setClosing(false)}
      body={`${bodVotes < bodTotal ? `Juri BOD baru ${bodVotes} dari ${bodTotal}. ` : ""}${audience < audienceTotal ? `${audienceTotal - audience} penonton belum menilai. ` : ""}Sesudah ditutup, kelompok ini tidak bisa dinilai lagi.`}
      onConfirm={() => { setClosing(false); void run({ action: "finish" }); }} />

    <ConfirmDialog open={asking && !locked} title="Acak urutan tampil?" confirmLabel="Acak sekarang" onCancel={() => setAsking(false)}
      body="Semua kelompok mendapat urutan baru, dan putarannya langsung tampil di layar panggung." onConfirm={() => void triggerShuffle()} />

    <Sheet open={!!editItem} onClose={() => setEditItem(null)} locked={busy} title={editItem?.id ? "Ubah penampilan" : "Tambah penampilan"} footer={<Button block disabled={busy} onClick={saveEdit}>Simpan</Button>}>
      {editItem && (
        <div className={css.stack}>
          {formError && <Banner tone="error">{formError}</Banner>}
          <div className={css.rowWrap} role="group" aria-label="Kelompok">
            {view.groups.map(group => <FilterChip key={group.id} selected={editGroup === group.id} onClick={() => setEditGroup(group.id)}>{group.name}</FilterChip>)}
          </div>
          <TextField label="Jam tampil" inputMode="decimal" value={editTime} onChange={e => setEditTime(e.target.value)} />
          {editItem.id && <Button block variant="danger-outline" icon={<Trash2 />} disabled={busy} onClick={() => removeTurn(editItem.id)}>Hapus penampilan</Button>}
        </div>
      )}
    </Sheet>
  </>;
}
