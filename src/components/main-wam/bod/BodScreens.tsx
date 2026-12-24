"use client";

import { useMemo, useState } from "react";
import { BarChart3, ChevronDown, ChevronUp, Leaf, ShieldCheck, Users } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, GroupBadge, Pill, TextField } from "@/components/main-wam/ui";
import { MBTI_SUMMARY, SAMPLE_ADMIN_PARTICIPANTS, mbtiGroupOf, type AdminParticipantRow, type MbtiGroup } from "@/lib/main-wam/admin/sample-admin-v2";
import { sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "../game/game.module.css";

/** Beranda BOD (FigCraft D5): tombol utama Buka Data BOD dan Klasemen langsung sementara. */
export function BodHomeScreen({ name, groups }: { name: string; groups: GroupStanding[] }) {
  const sorted = sortStandings(groups);
  return (
    <ScreenContent>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.row}>
            <span className={css.kicker}>KAM, 7 JAN · KOTA BATU</span>
            <Pill tone="primary"><ShieldCheck size={14} aria-hidden /> BOD</Pill>
          </div>
          <h2 className={css.heading}>Selamat datang, {name}</h2>
          <Button block icon={<BarChart3 />} href="/wam2026/bod/data">Buka Data BOD</Button>
        </section>

        <Banner tone="warning">Hanya untuk BOD · Klasemen sementara, poin terisi saat game dan misi berjalan.</Banner>

        <p className={css.kicker}>KLASEMEN LANGSUNG</p>
        {sorted.map((g, idx) => (
          <div key={g.id} className={css.card}>
            <div className={css.row}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className={css.numM}>{idx + 1}</span>
                <GroupBadge number={g.number} size="s" label={`Kelompok ${g.number}`} />
                <div>
                  <p className={css.body}><b>{g.name}</b></p>
                  <p className={css.kicker}>Spot {g.scores.gts} · Karaoke {g.scores.karaoke} · Bingo {g.scores.bingo} · Wahana {g.scores.wahana}</p>
                </div>
              </div>
              <span className={css.numM}>{standingTotal(g).toLocaleString("id-ID")}</span>
            </div>
          </div>
        ))}
      </div>
    </ScreenContent>
  );
}

/** Data BOD (FigCraft D5): skor per game, jejak karbon, dan daftar lengkap kuesioner/MBTI peserta (info baca-saja). */
/** The event's carbon estimate for BOD: kg CO2e and the participants counted; null when it cannot be counted yet. */
export type BodCarbon = { kg: number; people: number } | null;

export function BodDataScreen({ participants = SAMPLE_ADMIN_PARTICIPANTS, groups, carbon = null }: { participants?: AdminParticipantRow[]; groups: GroupStanding[]; carbon?: BodCarbon }) {
  const sorted = sortStandings(groups);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(participants[0]?.id ?? null);

  const mbtiCounts = useMemo(() => {
    const counts: Record<MbtiGroup, number> = { Analis: 0, Diplomat: 0, Penjaga: 0, Penjelajah: 0 };
    for (const p of participants) {
      const g = mbtiGroupOf(p.mbti);
      if (g) counts[g] += 1;
    }
    return counts;
  }, [participants]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(p =>
      p.fullName.toLowerCase().includes(q)
      || p.department.toLowerCase().includes(q)
      || (p.groupName ?? "").toLowerCase().includes(q)
      || (p.mbti ?? "").toLowerCase().includes(q),
    );
  }, [participants, query]);

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Banner tone="info">Hanya untuk BOD. Data kuesioner dan MBTI tampil sebagai informasi, tidak dipakai untuk pembagian kelompok.</Banner>

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Skor per game (6 kelompok)</h2>
            <Users size={18} aria-hidden />
          </div>
          {sorted.map(g => (
            <div key={g.id} className={css.row}>
              <span className={css.body}><b>{g.name}</b></span>
              <Pill tone="neutral">{standingTotal(g).toLocaleString("id-ID")} poin</Pill>
            </div>
          ))}
        </section>

        <section className={css.card}>
          <div className={css.row}>
            <h2 className={css.heading}>Jejak karbon acara</h2>
            <Leaf size={18} aria-hidden />
          </div>
          {carbon
            ? <>
              <p className={css.numL}>{Math.round(carbon.kg).toLocaleString("id-ID")} kg</p>
              <p className={css.body}>Estimasi CO₂e acara untuk {carbon.people.toLocaleString("id-ID")} peserta, dari perjalanan, hotel, dan makan.</p>
            </>
            : <p className={css.body}>Belum bisa dihitung. Angkanya muncul setelah panitia mengisi jarak perjalanan dan data acara di Admin.</p>}
        </section>

        <section className={css.card}>
          <h2 className={css.heading}>Kuesioner &amp; MBTI peserta</h2>
          <p className={css.body}>
            Analis {mbtiCounts.Analis} · Diplomat {mbtiCounts.Diplomat} · Penjaga {mbtiCounts.Penjaga} · Penjelajah {mbtiCounts.Penjelajah}
          </p>
          <TextField
            label="Cari peserta atau tipe MBTI"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Contoh: Rani, Finance, atau ENFP"
          />
          <div className={css.stack}>
            {filtered.map(person => {
              const expanded = openId === person.id;
              return (
                <div key={person.id} className={css.card}>
                  <button
                    type="button"
                    className={css.row}
                    style={{ width: "100%", background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left" }}
                    aria-expanded={expanded}
                    onClick={() => setOpenId(expanded ? null : person.id)}
                  >
                    <div>
                      <p className={css.body}><b>{person.fullName}</b></p>
                      <p className={css.kicker}>{person.department} · {person.groupName ?? (person.role === "Intern" ? "Intern" : "Tanpa kelompok")}</p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <Pill tone={person.mbti ? "primary" : "neutral"}>{person.mbti ?? "Belum"}</Pill>
                      {expanded ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                    </div>
                  </button>
                  {expanded && (
                    <div className={css.stack}>
                      {person.mbti && <p className={css.body}>{MBTI_SUMMARY[person.mbti] ?? ""}</p>}
                      {person.dietNote && <p className={css.kicker}>Catatan makan: {person.dietNote}</p>}
                      {person.answers.map(ans => (
                        <div key={ans.question}>
                          <p className={css.kicker}>{ans.question}</p>
                          <p className={css.body}>{ans.answer}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </ScreenContent>
  );
}
