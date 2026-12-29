"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RotateCcw, Shuffle, Trash2 } from "lucide-react";
import { Fold } from "@/components/main-wam/panitia/Fold";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, ConfirmDialog, FilterChip, IconButton, Pill, ProgressBar, Sheet, SwitchRow, TextField, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import {
  activeTurn,
  applyKaraokeStep,
  isOrderLocked,
  isScoredRound,
  justShuffled,
  KaraokeRefusal,
  nextTurnTime,
  ORDER_LOCKED,
  placeText,
  stepOf,
  upcomingTurn,
  wheelOrder,
  withRounds,
  type KaraokeControlInput,
  type KaraokeScreenMode,
  type KaraokeTurn,
  type KaraokeView,
} from "@/lib/main-wam/karaoke";
import { mainWamApi } from "@/lib/routes";
import { SpinWheel, useWheel, wheelLine } from "./SpinWheel";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

const MODES: { value: KaraokeScreenMode; label: string }[] = [
  { value: "tim", label: "Semua kelompok" }, { value: "jadwal", label: "Urutan tampil" }, { value: "tampil", label: "Yang sedang tampil" },
  { value: "vote", label: "Ajakan menilai" }, { value: "selesai", label: "Terima kasih" }, { value: "jeda", label: "Judul acara" },
];

/** Right after a shuffle, in place of everything else: the wheel of the stage screen, and the order as far as it was told. */
function WheelCard({ turns, groups, shuffledAt, ago, onDone }: { turns: KaraokeTurn[]; groups: KaraokeView["groups"]; shuffledAt: string; ago: number; onDone: () => void }) {
  const order = turns.map(turn => ({ name: turn.group, number: groups.find(group => group.id === turn.groupId)?.number ?? null }));
  const state = useWheel(ago, order.length);
  const over = state.phase === "selesai";
  useEffect(() => { if (over) onDone(); }, [over, onDone]);
  if (over) return null;
  const { title, text } = wheelLine(state, order);
  return (
    <section className={css.card} aria-label="Roda urutan tampil">
      <div className={css.wheelHead} aria-live="polite">
        <p className={css.body}>{text}</p>
        <h2 className={css.title}>{title}</h2>
      </div>
      <div className={css.wheel}><SpinWheel order={order} state={state} seed={Date.parse(shuffledAt)} /></div>
      <ol className={css.turnList}>
        {turns.map((turn, i) => (
          <li key={turn.id} className={css.turnRow}><span className={css.turnName}>{i < state.told ? turn.group : "Belum diputar"}<span className={css.turnTime}>{turn.time}</span></span></li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Ruang kontrol Karaoke Battle, for one hand on location, from the saved data (src/lib/server/main-wam/karaoke.ts):
 * the kelompok in front with its counts, the next step as the one main button at the bottom (buka penilaian, tutup,
 * panggil kelompok berikutnya) with a line on when to press it, and the order, where any waiting kelompok can be
 * called first. "Acak urutan" is always in sight there; a wheel then tells the order, on the stage screen and here at the
 * same moment (owner, 29 Dec 2026). "Reset Karaoke" puts everything back to the start, only in mode uji, so it is not
 * there on the evening itself.
 * Editing the order and what the TV shows (it follows the steps by itself) stay closed until needed.
 * A second round is added with one button, for fun, in the same order; it is judged on its own criteria (owner,
 * 29 Dec 2026) unless its switch is turned off.
 * Closing asks first: a kelompok closed cannot be scored again. Mode demo without a saved schedule runs the same
 * steps on the phone only.
 */
export function KaraokeControlScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView, stale] = useKaraokeView(mainWamApi.karaokeControl, initial);
  const [busy, setBusy] = useState(false);
  /** The shuffle whose wheel this phone has shown to the end. */
  const [told, setTold] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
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
  const rounds = withRounds(turns);
  const activeRound = rounds.find(t => t.id === active?.id)?.round ?? 1;
  const scored = isScoredRound(activeRound, view.live.secondScored);
  const hasSecond = rounds.some(t => t.round > 1);
  const locked = view.demo ? isOrderLocked(view, false) : !!view.orderLocked;
  const { audience, audienceTotal, bod: bodVotes, bodTotal } = view.counts;
  const shuffledAt = view.shuffledAt ?? null;
  const drawn = wheelOrder(turns);
  const wheel = shuffledAt && shuffledAt !== told && !view.live.voting && justShuffled(shuffledAt, Date.parse(shuffledAt) + (view.shuffledAgo ?? Infinity), drawn.length) ? shuffledAt : null;
  const wheelDone = useCallback(() => setTold(shuffledAt), [shuffledAt]);
  const savedVotes = view.savedVotes ?? 0;
  const secondNames = new Intl.ListFormat("id-ID").format((view.secondCriteria ?? []).map(item => item.label));

  /** One step: on the server, or on this phone for Mode demo's sample. True when it went through. */
  async function run(input: KaraokeControlInput, done?: string): Promise<boolean> {
    if (view.demo) {
      try {
        const next = applyKaraokeStep(view, input, { groups: view.groups, newId: () => `krk-${crypto.randomUUID()}` });
        setView({ ...view, ...next, ...(input.action === "shuffle" ? { shuffledAt: new Date().toISOString(), shuffledAgo: 0 } : input.action === "reset" ? { shuffledAt: null, savedVotes: 0 } : {}) });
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
  const hint = step === "idle" && !scored ? "Putaran kedua tidak dinilai. Tekan tombol di bawah sesudah penampilannya selesai." : step === "vote" ? "Tunggu sampai penonton dan juri selesai menilai, lalu tutup penilaian."
    : step === "done" ? (next ? `Panggil ${next.group} ke panggung.` : "Semua kelompok sudah tampil.")
      : paused ? "Penilaian sedang dijeda. Lanjutkan kalau sudah siap." : "Tunggu penampilannya selesai, lalu buka penilaian.";

  if (wheel) return (
    <ScreenContent>
      <WheelCard key={wheel} turns={drawn} groups={view.groups} shuffledAt={wheel} ago={view.shuffledAgo ?? 0} onDone={wheelDone} />
    </ScreenContent>
  );

  return <>
    <ScreenContent>
      <div className={css.stack}>
        {stale && <Banner tone="offline" title="Sambungan terputus">Angka di layar ini mungkin belum yang terbaru.</Banner>}
        {!view.demo && !view.migrated && <Banner tone="warning">Karaoke Battle menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        {active ? (
          <section className={css.card} aria-label="Kelompok yang tampil">
            <div className={css.row}>
              <p className={css.body}>{placeText(rounds, active.id)} · {active.time}</p>
              <Pill tone={step === "vote" ? "success" : "neutral"} dot={step === "vote"}>{step === "vote" ? "Sedang dinilai" : step === "done" ? "Selesai" : paused ? "Dijeda" : scored ? "Belum dinilai" : "Tidak dinilai"}</Pill>
            </div>
            <h2 className={css.title}>{active.group}</h2>
            {(step !== "idle" || paused) && scored && <>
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
          <Button block variant="secondary" icon={<Shuffle />} disabled={locked || busy || view.groups.length < 2} onClick={() => setAsking(true)}>Acak urutan</Button>
          {locked && <p className={css.body}>{ORDER_LOCKED}</p>}
          {turns.length > 0 && (
            <ul className={css.turnList}>
              {rounds.map(t => (
                <li key={t.id} className={css.turnRow}>
                  <span className={css.turnName}>{t.group}<span className={css.turnTime}>{t.time}{t.round > 1 ? " · Putaran kedua" : ""}</span></span>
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

        {turns.length > 0 && (
          <section className={css.card}>
            <h2 className={css.heading}>Putaran kedua</h2>
            {hasSecond ? (
              <SwitchRow title="Dinilai" checked={view.live.secondScored === true} disabled={busy || (step === "vote" && activeRound > 1)}
                sub={view.live.secondScored ? `Peserta dan BOD menilai ${secondNames}. Hasilnya dirata-rata dengan putaran pertama.` : "Untuk seru-seruan. Tidak ada form nilai dan tidak memengaruhi hasil."}
                onChange={on => void run({ action: "second_scored", on }, on ? "Putaran kedua dinilai" : "Putaran kedua tidak dinilai")} />
            ) : <>
              <p className={css.body}>Semua kelompok tampil sekali lagi untuk seru-seruan, dengan urutan yang sama. Yang dinilai {secondNames}.</p>
              <Button block variant="secondary" icon={<Plus />} disabled={busy} onClick={() => void run({ action: "second_add" }, "Putaran kedua ditambahkan")}>Tambah putaran kedua</Button>
            </>}
          </section>
        )}

        <Fold title="Layar TV">
          <p className={css.body}>Layar TV mengikuti tombol di bawah dengan sendirinya. Ganti di sini hanya kalau perlu.</p>
          <div className={css.rowWrap} role="group" aria-label="Yang tampil di layar TV">
            {MODES.map(({ value, label }) => (
              <FilterChip key={value} selected={screenMode === value} disabled={busy || (value === "vote" && step !== "vote")} onClick={() => void run({ action: "screen", mode: value })}>{label}</FilterChip>
            ))}
          </div>
          <section className={css.stage16x9} aria-label="Pratinjau layar besar Karaoke Battle">
            {screenMode === "tim" ? (
              <>
                <span className={css.kickerDark}>SIAPA TAMPIL DULU?</span>
                <div className={css.rowWrap} style={{ justifyContent: "center" }}>
                  {groupNames.map(name => <Pill key={name} tone="onmedia">{name}</Pill>)}
                </div>
              </>
            ) : screenMode === "jadwal" ? (
              <>
                <span className={css.kickerDark}>URUTAN TAMPIL</span>
                <div className={css.stageList}>{rounds.filter(t => t.round === (active?.status === "selesai" && next ? rounds.find(r => r.id === next.id)?.round : activeRound)).map(t => <p key={t.id} className={css.bodyDark}>{t.time} · {t.group}</p>)}</div>
              </>
            ) : screenMode === "tampil" ? (
              <>
                <span className={css.kickerDark}>GILIRAN TAMPIL</span>
                <p className={css.stageBig}>{active?.group}</p>
                {active && <p className={css.bodyDark}>{placeText(rounds, active.id)}</p>}
              </>
            ) : screenMode === "vote" ? (
              <>
                <span className={css.kickerDark}>NILAI {active?.group.toUpperCase()}</span>
                <p className={css.stageVotes}>{audience + bodVotes} / {audienceTotal + bodTotal}</p>
                <p className={css.bodyDark}>foto muncul, satu untuk tiap orang yang sudah menilai</p>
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

        {view.canReset && (
          <section className={css.card}>
            <h2 className={css.heading}>Uji coba</h2>
            <p className={css.body}>Kembalikan Karaoke ke awal supaya bisa diuji lagi. Tombol ini hanya ada selama mode uji.</p>
            <Button block variant="danger-outline" icon={<RotateCcw />} disabled={busy} onClick={() => setResetting(true)}>Reset Karaoke</Button>
          </section>
        )}
      </div>
    </ScreenContent>

    {active && !(step === "done" && !next) && (
      <ActionBar className={css.bar} row={step === "vote"}>
        {step === "vote" ? <>
          {main("Jeda", () => void run({ action: "pause" }), "secondary")}
          {main("Tutup penilaian", () => setClosing(true))}
        </> : step === "idle" && !scored ? main(`${active.group} selesai tampil`, () => void run({ action: "finish" }))
          : step === "idle" ? main(`${paused ? "Lanjutkan" : "Buka"} penilaian ${active.group}`, () => void run({ action: "vote_open" }))
          : main(`Panggil ${next?.group}`, () => void run({ action: "next" }))}
      </ActionBar>
    )}

    <ConfirmDialog open={closing && step === "vote"} title={`Tutup penilaian ${active?.group ?? ""}?`} confirmLabel="Tutup penilaian" onCancel={() => setClosing(false)}
      body={`${bodVotes < bodTotal ? `Juri BOD baru ${bodVotes} dari ${bodTotal}. ` : ""}${audience < audienceTotal ? `${audienceTotal - audience} penonton belum menilai. ` : ""}Sesudah ditutup, kelompok ini tidak bisa dinilai lagi.`}
      onConfirm={() => { setClosing(false); void run({ action: "finish" }); }} />

    <ConfirmDialog open={asking && !locked} title="Acak urutan tampil?" confirmLabel="Acak sekarang" onCancel={() => setAsking(false)}
      body={`Semua kelompok mendapat urutan baru${hasSecond ? ", putaran kedua ikut" : ""}. Roda langsung berputar di layar panggung dan di HP ini.`} onConfirm={() => { setAsking(false); void run({ action: "shuffle" }); }} />

    <ConfirmDialog open={resetting && !!view.canReset} tone="danger" icon={RotateCcw} title="Reset Karaoke?" confirmLabel="Reset Karaoke" onCancel={() => setResetting(false)}
      body={`${savedVotes ? `${savedVotes} nilai yang sudah masuk dihapus dan tidak bisa dikembalikan.` : "Belum ada nilai yang tersimpan."} Semua kelompok kembali menunggu${hasSecond ? ", putaran kedua dihapus" : ""}, dan layar TV kembali ke awal. Urutan, jam, dan kriteria tetap.`}
      onConfirm={() => { setResetting(false); void run({ action: "reset" }, "Karaoke kembali ke awal"); }} />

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
