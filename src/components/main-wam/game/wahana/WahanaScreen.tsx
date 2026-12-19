"use client";

import { useState } from "react";
import { Camera, Filter } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ChipRow, FilterChip, GroupBadge, Pill, Sheet, useToast } from "@/components/main-wam/ui";
import { SAMPLE_WAHANA_RIDES, type WahanaRideSample, type WahanaTier } from "@/lib/main-wam/sample-v2";
import css from "../game.module.css";

const TIERS: ("Semua" | WahanaTier)[] = ["Semua", "Ekstrem", "Adrenalin", "Seru", "Santai"];
const TEAM_PROGRESS = [
  { name: "Rani", count: 2 },
  { name: "Bima", count: 3 },
  { name: "Dimas", count: 2 },
  { name: "Sari", count: 1 },
  { name: "Nanda", count: 2 },
  { name: "Raka", count: 2 },
];

/** Tantangan Wahana Jatim Park 1 (FigCraft halaman 23): satu halaman tanpa tab. */
export function WahanaScreen() {
  const [tier, setTier] = useState<"Semua" | WahanaTier>("Semua");
  const [rides, setRides] = useState<WahanaRideSample[]>(SAMPLE_WAHANA_RIDES.filter(r => !r.reserve));
  const [picked, setPicked] = useState<WahanaRideSample | null>(null);
  const [mySlotId, setMySlotId] = useState<string | null>(null);
  const toast = useToast();

  const shown = rides.filter(r => tier === "Semua" || r.tier === tier);

  function claimSlot(ride: WahanaRideSample) {
    if (!ride.active) return;
    setMySlotId(ride.id);
    setRides(prev => prev.map(r => r.id === ride.id ? { ...r, slotsTaken: Math.min(r.slotsTotal, r.slotsTaken + 1) } : r));
    setPicked(null);
    toast.show({ text: `Slot ${ride.name} dipegang (otomatis lepas 45 menit)`, tone: "success" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <GroupBadge number={1} size="s" label="Kelompok 1 Paralayang" />
              <div>
                <p className={css.kicker}>GAME 4 · JATIM PARK 1 · 09.00 sampai 13.00</p>
                <h2 className={css.heading}>Wahana Jatim Park 1</h2>
              </div>
            </div>
            <Pill tone="primary">655 poin</Pill>
          </div>
          <div className={css.rowWrap}>
            <Pill tone="success">Bonus kompak +100</Pill>
            <Pill tone="success">Bonus jelajah +75</Pill>
          </div>
          <p className={css.body}>Maksimal 3 wahana berbeda per orang, 1 slot dipegang sekaligus. Pemotret berdiri di luar pagar wahana.</p>
          <Banner tone="warning">Mode demo · data contoh sebelum migrasi 202612190003.</Banner>
        </section>

        <div className={css.memberStrip} aria-label="Progres anggota kelompok">
          {TEAM_PROGRESS.map(m => (
            <span key={m.name} className={css.memberChip}>{m.name} · {m.count}/3</span>
          ))}
        </div>

        <ChipRow scroll label="Saring tingkat wahana">
          {TIERS.map(t => (
            <FilterChip key={t} selected={tier === t} icon={t === "Semua" ? Filter : undefined} onClick={() => setTier(t)}>
              {t}
            </FilterChip>
          ))}
        </ChipRow>

        <div className={css.rideGrid}>
          {shown.map(r => (
            <button
              key={r.id}
              type="button"
              className={`${css.rideCard} ${!r.active ? css.rideCardOff : ""}`}
              onClick={() => setPicked(r)}
            >
              <span className={css.rideText}>
                <span className={css.rideName}>{r.name}</span>
                <span className={css.rideMeta}>{r.tier} · {r.heightReq} · +{r.points} poin</span>
              </span>
              <Pill tone={!r.active ? "neutral" : mySlotId === r.id ? "active" : r.slotsTaken >= r.slotsTotal ? "warning" : "success"}>
                {!r.active ? "Nonaktif" : mySlotId === r.id ? "Slotmu" : `${r.slotsTaken}/${r.slotsTotal} slot`}
              </Pill>
            </button>
          ))}
        </div>

        <Sheet
          open={!!picked}
          onClose={() => setPicked(null)}
          title={picked?.name ?? "Wahana"}
          subtitle={picked ? `${picked.tier} · +${picked.points} poin · ${picked.heightReq}` : undefined}
        >
          {picked && (
            <div className={css.stack}>
              <p className={css.body}>Slot kelompok: {picked.slotsTaken} dari {picked.slotsTotal} terpakai.</p>
              {picked.active ? (
                <>
                  <Button block onClick={() => claimSlot(picked)} disabled={mySlotId === picked.id}>
                    {mySlotId === picked.id ? "Kamu sedang memegang slot" : "Ambil slot wahana"}
                  </Button>
                  <Button block variant="secondary" icon={<Camera />} onClick={() => { setPicked(null); toast.show({ text: "Kamera untuk teman siap digunakan", tone: "info" }); }}>
                    Kamera untuk teman
                  </Button>
                </>
              ) : (
                <Banner tone="warning">Wahana ini sedang dinonaktifkan sementara oleh panitia.</Banner>
              )}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
