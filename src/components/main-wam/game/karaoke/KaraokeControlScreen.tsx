"use client";

import { useState } from "react";
import { Pencil, Plus, Shuffle, Trash2, TriangleAlert } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { SAMPLE_GROUPS_V2, SAMPLE_KARAOKE_BATTLES, type KaraokeBattleSample, type KaraokeScreenMode } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

type VoteStep = "idle" | "voteA" | "voteB" | "done";
const GROUP_NAMES = SAMPLE_GROUPS_V2.map(g => g.name);

/**
 * Ruang kontrol panitia Karaoke Battle (desain final 9aj, satu halaman HP).
 * Pratinjau layar besar 16:9 gelap, segmen Tampilkan di layar, Acak pasangan,
 * kartu battle aktif dengan satu tombol besar berurutan, dan jadwal battle.
 */
export function KaraokeControlScreen() {
  const [screenMode, setScreenMode] = useState<KaraokeScreenMode>("tim");
  const [battles, setBattles] = useState<KaraokeBattleSample[]>(SAMPLE_KARAOKE_BATTLES);
  const [activeIdx, setActiveIdx] = useState(1);
  const [voteStep, setVoteStep] = useState<VoteStep>("idle");
  const [shuffling, setShuffling] = useState(false);
  const [started, setStarted] = useState(false);
  const [editItem, setEditItem] = useState<KaraokeBattleSample | null>(null);
  const [editA, setEditA] = useState("");
  const [editB, setEditB] = useState("");
  const [editTime, setEditTime] = useState("");
  const [formError, setFormError] = useState("");
  const toast = useToast();

  const audienceVotes = voteStep === "idle" ? 0 : voteStep === "voteA" ? 34 : 41;
  const bodVotes = voteStep === "idle" ? 0 : voteStep === "voteA" ? 1 : 2;
  const active = battles[activeIdx] ?? battles[0];
  const votingTeam = voteStep === "voteB" ? active?.groupB : active?.groupA;

  function triggerShuffle() {
    if (started) return;
    setShuffling(true);
    setScreenMode("tim");
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      const shuffled = [...GROUP_NAMES].sort(() => Math.random() - 0.5);
      setBattles([
        { id: "krk-1", order: 1, day: "Sel 5 Jan", groupA: shuffled[0], groupB: shuffled[1], time: "19.30", status: "menunggu" },
        { id: "krk-2", order: 2, day: "Sel 5 Jan", groupA: shuffled[2], groupB: shuffled[3], time: "19.50", status: "menunggu" },
        { id: "krk-3", order: 3, day: "Sel 5 Jan", groupA: shuffled[4], groupB: shuffled[5], time: "20.10", status: "menunggu" },
      ]);
      setShuffling(false);
      toast.show({ text: "Pasangan battle diacak", tone: "success" });
    };
    if (reduced) finish();
    else window.setTimeout(finish, 900);
  }

  function advanceVote() {
    if (!active) return;
    if (voteStep === "idle") {
      setStarted(true);
      setVoteStep("voteA");
      setScreenMode("vote");
      setBattles(prev => prev.map((b, i) => i === activeIdx ? { ...b, status: "berlangsung" } : b));
    } else if (voteStep === "voteA") {
      setVoteStep("voteB");
      setScreenMode("vote");
    } else if (voteStep === "voteB") {
      setVoteStep("done");
      setScreenMode("selesai");
      setBattles(prev => prev.map((b, i) => i === activeIdx ? { ...b, status: "selesai" } : b));
    } else {
      const next = (activeIdx + 1) % battles.length;
      setActiveIdx(next);
      setVoteStep("idle");
      setScreenMode("vs");
    }
  }

  function openEdit(b: KaraokeBattleSample) {
    setEditItem(b);
    setEditA(b.groupA);
    setEditB(b.groupB);
    setEditTime(b.time);
    setFormError("");
  }

  function saveEdit() {
    if (!editItem) return;
    if (!editA.trim() || !editB.trim() || editA.trim() === editB.trim()) {
      setFormError("Kelompok A dan Kelompok B tidak boleh sama.");
      return;
    }
    setBattles(prev => prev.map(b => b.id === editItem.id ? { ...b, groupA: editA.trim(), groupB: editB.trim(), time: editTime.trim() || b.time } : b));
    setEditItem(null);
    toast.show({ text: "Battle diperbarui", tone: "success" });
  }

  function addBattle() {
    const next: KaraokeBattleSample = {
      id: `krk-${Date.now()}`,
      order: battles.length + 1,
      day: "Sel 5 Jan",
      groupA: GROUP_NAMES[0],
      groupB: GROUP_NAMES[1],
      time: "20.30",
      status: "menunggu",
    };
    setBattles(prev => [...prev, next]);
    openEdit(next);
  }

  function removeBattle(id: string) {
    setBattles(prev => prev.filter(b => b.id !== id));
    setEditItem(null);
    toast.show({ text: "Battle dihapus", tone: "info" });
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
                {GROUP_NAMES.map(name => <Pill key={name} tone="onmedia">{name}</Pill>)}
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
              <p className={css.stageVotes}>{audienceVotes} / 50</p>
              <p className={css.bodyDark}>penonton sudah menilai · BOD {bodVotes} / 2</p>
              <div className={css.stageBar}><div className={css.stageBarFill} style={{ width: `${Math.min(100, (audienceVotes / 50) * 100)}%` }} /></div>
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
            onChange={setScreenMode}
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
          <Button block variant="secondary" icon={<Shuffle />} disabled={started || shuffling} onClick={triggerShuffle}>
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
            <p className={css.body}>Penonton {audienceVotes}/50 · BOD {bodVotes}/2</p>
            {(voteStep === "voteA" || voteStep === "voteB") && bodVotes < 2 && (
              <Banner tone="warning" icon={<TriangleAlert />}>Penilaian BOD belum lengkap ({bodVotes} dari 2).</Banner>
            )}
            <Button block onClick={advanceVote}>{nextActionLabel}</Button>
            {(voteStep === "voteA" || voteStep === "voteB") && (
              <Button block variant="text" onClick={() => { setVoteStep("idle"); setScreenMode("jeda"); }}>
                Tutup vote tanpa lanjut
              </Button>
            )}
          </section>
        )}

        {/* 5. Jadwal battle */}
        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Jadwal battle</h2>
            <Button size="m" variant="secondary" icon={<Plus />} onClick={addBattle}>Tambah</Button>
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

        <Sheet open={!!editItem} onClose={() => setEditItem(null)} title="Ubah battle">
          {editItem && (
            <div className={css.stack}>
              {formError && <Banner tone="error">{formError}</Banner>}
              <TextField label="Kelompok A" value={editA} onChange={e => setEditA(e.target.value)} />
              <TextField label="Kelompok B" value={editB} onChange={e => setEditB(e.target.value)} />
              <TextField label="Jam (DRAF)" value={editTime} onChange={e => setEditTime(e.target.value)} />
              <Button block onClick={saveEdit}>Simpan perubahan</Button>
              <Button block variant="danger-outline" icon={<Trash2 />} onClick={() => removeBattle(editItem.id)}>Hapus battle</Button>
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
