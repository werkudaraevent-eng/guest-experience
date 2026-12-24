"use client";

import { useState } from "react";
import { Pencil, Plus, Shuffle, Trash2, TriangleAlert } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import {
  activeBattle,
  applyKaraokeStep,
  KaraokeRefusal,
  performerName,
  stepOf,
  type KaraokeBattle,
  type KaraokeControlInput,
  type KaraokeScreenMode,
  type KaraokeView,
} from "@/lib/main-wam/karaoke";
import { mainWamApi } from "@/lib/routes";
import { useKaraokeView } from "./useKaraokeView";
import css from "../game.module.css";

/**
 * Ruang kontrol panitia Karaoke Battle (desain final 9aj, satu halaman HP), dari data tersimpan
 * (src/lib/server/main-wam/karaoke.ts): pratinjau layar besar 16:9 gelap, segmen Tampilkan di layar,
 * Acak pasangan, kartu battle aktif dengan satu tombol besar berurutan, dan jadwal battle. Tiap langkah
 * dikirim ke server; Mode demo tanpa battle tersimpan menjalankan langkah yang sama di HP saja.
 */
export function KaraokeControlScreen({ initial }: { initial: KaraokeView }) {
  const [view, setView] = useKaraokeView(mainWamApi.karaokeControl, initial);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [editItem, setEditItem] = useState<KaraokeBattle | null>(null);
  const [editA, setEditA] = useState("");
  const [editB, setEditB] = useState("");
  const [editTime, setEditTime] = useState("");
  const [formError, setFormError] = useState("");
  const toast = useToast();

  const battles = view.battles;
  const groupNames = view.groups.map(g => g.name);
  const screenMode = view.live.screenMode;
  const active = activeBattle(battles, view.live);
  const voteStep = stepOf(active, view.live);
  const started = battles.some(b => b.status !== "menunggu");
  const { audience, audienceTotal, bod: bodVotes, bodTotal } = view.counts;
  const votingTeam = active && view.live.votingTeam ? performerName(active, view.live.votingTeam) : active?.groupA;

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
    if (ok) toast.show({ text: "Pasangan battle diacak", tone: "success" });
  }

  function advanceVote() {
    if (!active) return;
    if (voteStep === "idle") void run({ action: "vote_open", team: "a" });
    else if (voteStep === "voteA") void run({ action: "vote_open", team: "b" });
    else if (voteStep === "voteB") void run({ action: "finish" });
    else void run({ action: "next" });
  }

  function openEdit(b: KaraokeBattle | null) {
    setEditItem(b ?? { id: "", order: battles.length + 1, time: "20.30", status: "menunggu", groupAId: null, groupBId: null, groupA: groupNames[0] ?? "", groupB: groupNames[1] ?? "" });
    setEditA(b?.groupA ?? groupNames[0] ?? "");
    setEditB(b?.groupB ?? groupNames[1] ?? "");
    setEditTime(b?.time ?? "20.30");
    setFormError("");
  }

  async function saveEdit() {
    if (!editItem) return;
    if (!editA.trim() || !editB.trim() || editA.trim().toLowerCase() === editB.trim().toLowerCase()) {
      setFormError("Kelompok A dan Kelompok B tidak boleh sama.");
      return;
    }
    const idOf = (name: string) => view.groups.find(g => g.name.toLowerCase() === name.trim().toLowerCase())?.id;
    const groupAId = idOf(editA);
    const groupBId = idOf(editB);
    if (!groupAId || !groupBId) {
      setFormError(`Tulis nama kelompok seperti di daftar: ${groupNames.join(", ")}.`);
      return;
    }
    const time = editTime.trim() || editItem.time;
    if (!/^([01]\d|2[0-3])[.:][0-5]\d$/.test(time)) {
      setFormError("Tulis jam seperti 19.30.");
      return;
    }
    const ok = await run({ action: "battle_save", ...(editItem.id ? { id: editItem.id } : {}), groupAId, groupBId, time }, editItem.id ? "Battle diperbarui" : "Battle ditambahkan");
    if (ok) setEditItem(null);
  }

  async function removeBattle(id: string) {
    if (!id) { setEditItem(null); return; }
    const ok = await run({ action: "battle_delete", id }, "Battle dihapus");
    if (ok) setEditItem(null);
  }

  const nextActionLabel = voteStep === "idle"
    ? `Buka vote ${active?.groupA ?? "A"}`
    : voteStep === "voteA"
      ? `Ganti vote ke ${active?.groupB ?? "B"}`
      : voteStep === "voteB"
        ? "Tutup vote dan selesai"
        : "Siapkan battle berikutnya";

  return (
    <ScreenContent>
      <div className={css.stack}>
        {/* 1. Pratinjau layar besar 16:9 gelap */}
        <section className={css.stage16x9} aria-label="Pratinjau layar besar Karaoke Battle">
          {shuffling ? (
            <>
              <span className={css.kickerDark}>MENGACAK PASANGAN</span>
              <p className={css.stageBig}>Siapa melawan siapa?</p>
            </>
          ) : screenMode === "tim" ? (
            <>
              <span className={css.kickerDark}>SIAPA MELAWAN SIAPA?</span>
              <div className={css.rowWrap} style={{ justifyContent: "center" }}>
                {groupNames.map(name => <Pill key={name} tone="onmedia">{name}</Pill>)}
              </div>
            </>
          ) : screenMode === "jadwal" ? (
            <>
              <span className={css.kickerDark}>JADWAL BATTLE</span>
              {battles.map(b => <p key={b.id} className={css.bodyDark}>{b.time} · {b.groupA} vs {b.groupB}</p>)}
            </>
          ) : screenMode === "vs" ? (
            <>
              <span className={css.kickerDark}>BATTLE {active?.order}</span>
              <p className={css.stageBig}>{active?.groupA} VS {active?.groupB}</p>
            </>
          ) : screenMode === "vote" ? (
            <>
              <span className={css.kickerDark}>NILAI {votingTeam?.toUpperCase()}</span>
              <p className={css.stageVotes}>{audience} / {audienceTotal}</p>
              <p className={css.bodyDark}>penonton sudah menilai · BOD {bodVotes} / {bodTotal}</p>
              <div className={css.stageBar}><div className={css.stageBarFill} style={{ width: `${audienceTotal ? Math.min(100, (audience / audienceTotal) * 100) : 0}%` }} /></div>
              <p className={css.bodyDark}>Buka aplikasi WAM untuk menilai</p>
            </>
          ) : screenMode === "selesai" ? (
            <>
              <span className={css.kickerDark}>BATTLE SELESAI</span>
              <p className={css.stageBig}>{active?.groupA} vs {active?.groupB} selesai</p>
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
              { value: "vs", label: "VS" },
              { value: "vote", label: "Vote", disabled: voteStep === "idle" || voteStep === "done" },
              { value: "selesai", label: "Selesai" },
              { value: "jeda", label: "Jeda" },
            ]}
          />
        </section>

        {/* 3. Acak pasangan */}
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Acak pasangan</h2>
            <Pill tone={started ? "neutral" : "success"}>{started ? "Terkunci" : "Siap"}</Pill>
          </div>
          <Button block variant="secondary" icon={<Shuffle />} disabled={started || shuffling || busy} onClick={triggerShuffle}>
            {started ? "Terkunci setelah battle 1 mulai" : "Acak pasangan"}
          </Button>
        </section>

        {/* 4. Battle aktif */}
        {active && (
          <section className={css.card}>
            <div className={css.row}>
              <h2 className={css.heading}>{active.groupA} vs {active.groupB}</h2>
              <Pill tone={voteStep === "voteA" || voteStep === "voteB" ? "active" : "neutral"}>
                {voteStep === "idle" ? "Siap" : voteStep === "voteA" ? `Vote ${active.groupA}` : voteStep === "voteB" ? `Vote ${active.groupB}` : "Selesai"}
              </Pill>
            </div>
            <p className={css.body}>Penonton {audience}/{audienceTotal} · BOD {bodVotes}/{bodTotal}</p>
            {(voteStep === "voteA" || voteStep === "voteB") && bodVotes < bodTotal && (
              <Banner tone="warning" icon={<TriangleAlert />}>Penilaian BOD belum lengkap ({bodVotes} dari {bodTotal}).</Banner>
            )}
            <Button block disabled={busy} onClick={advanceVote}>{nextActionLabel}</Button>
            {(voteStep === "voteA" || voteStep === "voteB") && (
              <Button block variant="text" disabled={busy} onClick={() => void run({ action: "pause" })}>
                Tutup vote tanpa lanjut
              </Button>
            )}
          </section>
        )}

        {/* 5. Jadwal battle */}
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Jadwal battle</h2>
            <Button size="m" variant="secondary" icon={<Plus />} disabled={view.groups.length < 2} onClick={() => openEdit(null)}>Tambah</Button>
          </div>
          {battles.map(b => (
            <div key={b.id} className={css.row}>
              <div>
                <p className={css.body}><b>{b.time}</b> · {b.groupA} vs {b.groupB}</p>
              </div>
              <div className={css.rowWrap}>
                <Pill tone={b.status === "berlangsung" ? "active" : b.status === "selesai" ? "success" : "neutral"}>
                  {b.status === "berlangsung" ? "Berlangsung" : b.status === "selesai" ? "Selesai" : "Menunggu"}
                </Pill>
                {b.status === "menunggu" && (
                  <Button size="m" variant="text" icon={<Pencil />} onClick={() => openEdit(b)}>Ubah</Button>
                )}
              </div>
            </div>
          ))}
        </section>

        {!view.demo && !view.migrated && <Banner tone="warning">Karaoke Battle menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}

        <Sheet open={!!editItem} onClose={() => setEditItem(null)} title="Ubah battle">
          {editItem && (
            <div className={css.stack}>
              {formError && <Banner tone="error">{formError}</Banner>}
              <TextField label="Kelompok A" value={editA} onChange={e => setEditA(e.target.value)} />
              <TextField label="Kelompok B" value={editB} onChange={e => setEditB(e.target.value)} />
              <TextField label="Jam (DRAF)" value={editTime} onChange={e => setEditTime(e.target.value)} />
              <Button block disabled={busy} onClick={saveEdit}>Simpan perubahan</Button>
              <Button block variant="danger-outline" icon={<Trash2 />} disabled={busy} onClick={() => removeBattle(editItem.id)}>Hapus battle</Button>
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
