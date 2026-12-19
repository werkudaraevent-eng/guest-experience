"use client";

import Link from "next/link";
import { useState } from "react";
import { SAMPLE_BINGO_CELLS, SAMPLE_GROUPS_V2, SAMPLE_GTS_SESSIONS, SAMPLE_KARAOKE_BATTLES, SAMPLE_VOTE_SESSIONS, SAMPLE_WAHANA_RIDES, groupTotalScore } from "@/lib/main-wam/sample-v2";

type Tab = "gts" | "karaoke" | "bingo" | "wahana" | "vote" | "wlm";

const TABS: { key: Tab; label: string }[] = [
  { key: "gts", label: "Guess the Spot" },
  { key: "karaoke", label: "Karaoke Battle" },
  { key: "bingo", label: "Night Bingo" },
  { key: "wahana", label: "Wahana JTP1" },
  { key: "vote", label: "Vote" },
  { key: "wlm", label: "Poin WLM" },
];

const WLM_ROWS = [
  { name: "Dewi", group: "Tugu", personal: 1307, bonus: 5220, size: 10 },
  { name: "Wira", group: "Coban Rondo", personal: 1200, bonus: 4934, size: 10 },
  { name: "Rani", group: "Paralayang", personal: 1420, bonus: 2520, size: 10 },
  { name: "Putra", group: "Kayutangan", personal: 1129, bonus: 3410, size: 10 },
  { name: "Ayu", group: "Jodipan", personal: 1084, bonus: 3480, size: 10 },
  { name: "Yoga", group: "Cangar", personal: 942, bonus: 3324, size: 10 },
];

export function GameAdmin() {
  const [tab, setTab] = useState<Tab>("gts");
  const [wlmSent, setWlmSent] = useState(false);
  const [karaokeInclude, setKaraokeInclude] = useState(true);
  const [rideActive, setRideActive] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SAMPLE_WAHANA_RIDES.map(r => [r.id, r.active])),
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: "1px solid var(--line, #EADFD3)",
              background: tab === t.key ? "var(--ink, #2B2220)" : "var(--surface, #FFFFFF)",
              color: tab === t.key ? "var(--surface, #FFFFFF)" : "var(--ink, #2B2220)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "gts" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p>2 sesi · Bank 30 spot Kota Batu · 5 slot per sesi (Tingkat 1 sampai 4 dan Bonus). Data contoh sebelum migrasi 202612190003.</p>
          {SAMPLE_GTS_SESSIONS.map(s => (
            <div key={s.id} style={{ padding: 16, borderRadius: 12, border: "1px solid var(--line, #EADFD3)", background: "var(--surface, #FFFFFF)" }}>
              <h3 style={{ margin: "0 0 8px" }}>{s.title} ({s.exampleWindow})</h3>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "6px 4px" }}>Slot</th>
                    <th style={{ textAlign: "left", padding: "6px 4px" }}>Kisi</th>
                    <th style={{ textAlign: "left", padding: "6px 4px" }}>Nama spot</th>
                    <th style={{ textAlign: "left", padding: "6px 4px" }}>Target</th>
                  </tr>
                </thead>
                <tbody>
                  {s.levels.map(l => (
                    <tr key={l.level} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                      <td style={{ padding: "6px 4px" }}>{l.label}</td>
                      <td style={{ padding: "6px 4px" }}>{l.grid}×{l.grid}</td>
                      <td style={{ padding: "6px 4px" }}>{l.answer}</td>
                      <td style={{ padding: "6px 4px" }}>{Math.floor(l.targetSec / 60)} menit</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      )}

      {tab === "karaoke" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={karaokeInclude} onChange={e => setKaraokeInclude(e.target.checked)} />
            Ikut Klasemen WAM (desain final 9aj)
          </label>
          <p><strong>Jadwal:</strong> Malam Hari 1 (Selasa 5 Jan 2027, 19.30 sampai 21.00). Kendali saat acara berpindah ke <Link href="/wam2026/kelola/game/karaoke" style={{ textDecoration: "underline" }}>Ruang kontrol HP panitia</Link>.</p>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--surface, #FFFFFF)" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Jam (Malam 1)</th>
                <th style={{ textAlign: "left", padding: 8 }}>Pasangan</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_KARAOKE_BATTLES.map(b => (
                <tr key={b.id} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                  <td style={{ padding: 8 }}>{b.time}</td>
                  <td style={{ padding: 8 }}>{b.groupA} vs {b.groupB}</td>
                  <td style={{ padding: 8 }}>{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "bingo" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p><strong>Jadwal:</strong> Malam Hari 2 (Rabu 6 Jan 2027, 19.30 sampai 21.00 di Batu Night Spectacular).</p>
          <p>Papan 4×4 (16 misi) · Ambang AI: otomatis lolos ≥ 85%, tinjau ≥ 50% · Maks kirim ulang 5 kali.</p>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--surface, #FFFFFF)" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Posisi</th>
                <th style={{ textAlign: "left", padding: 8 }}>Kategori</th>
                <th style={{ textAlign: "left", padding: 8 }}>Misi</th>
                <th style={{ textAlign: "left", padding: 8 }}>Poin</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_BINGO_CELLS.map(c => (
                <tr key={c.id} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                  <td style={{ padding: 8 }}>B{c.row + 1}K{c.col + 1}</td>
                  <td style={{ padding: 8 }}>{c.category}</td>
                  <td style={{ padding: 8 }}>{c.title}</td>
                  <td style={{ padding: 8 }}>{c.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "wahana" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p>13 wahana utama + 1 cadangan · Slot 3 per wahana per kelompok.</p>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--surface, #FFFFFF)" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Wahana</th>
                <th style={{ textAlign: "left", padding: 8 }}>Tingkat</th>
                <th style={{ textAlign: "left", padding: 8 }}>Poin</th>
                <th style={{ textAlign: "left", padding: 8 }}>Syarat</th>
                <th style={{ textAlign: "left", padding: 8 }}>Aktif</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_WAHANA_RIDES.map(r => (
                <tr key={r.id} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                  <td style={{ padding: 8 }}>{r.name}{r.reserve ? " (Cadangan)" : ""}</td>
                  <td style={{ padding: 8 }}>{r.tier}</td>
                  <td style={{ padding: 8 }}>{r.points}</td>
                  <td style={{ padding: 8 }}>{r.heightReq}</td>
                  <td style={{ padding: 8 }}>
                    <input
                      type="checkbox"
                      checked={rideActive[r.id] ?? true}
                      onChange={e => setRideActive(p => ({ ...p, [r.id]: e.target.checked }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "vote" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--surface, #FFFFFF)" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Sesi Vote</th>
                <th style={{ textAlign: "left", padding: 8 }}>Durasi</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Pemilih</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_VOTE_SESSIONS.map(v => (
                <tr key={v.id} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                  <td style={{ padding: 8 }}>{v.title}</td>
                  <td style={{ padding: 8 }}>{v.durationMin} menit</td>
                  <td style={{ padding: 8 }}>{v.status}</td>
                  <td style={{ padding: 8 }}>{v.votersCount} / {v.totalVoters}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "wlm" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <p>Hanya admin desktop yang dapat mengirim poin ke WLM sesudah Grand Reveal di Award Night. Rumus: Pribadi + pembulatan atas (Bonus kelompok ÷ jumlah anggota). Faktor WLM ×1 (DRAF).</p>
          <p>Total skor kelompok saat ini: {SAMPLE_GROUPS_V2.map(g => `${g.name} ${groupTotalScore(g)}`).join(" · ")}</p>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "var(--surface, #FFFFFF)" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Nama (contoh)</th>
                <th style={{ textAlign: "left", padding: 8 }}>Kelompok</th>
                <th style={{ textAlign: "right", padding: 8 }}>Pribadi</th>
                <th style={{ textAlign: "right", padding: 8 }}>Bagian bonus</th>
                <th style={{ textAlign: "right", padding: 8 }}>Total WLM</th>
              </tr>
            </thead>
            <tbody>
              {WLM_ROWS.map(r => {
                const share = Math.ceil(r.bonus / r.size);
                return (
                  <tr key={r.name} style={{ borderTop: "1px solid var(--line, #EADFD3)" }}>
                    <td style={{ padding: 8 }}>{r.name}</td>
                    <td style={{ padding: 8 }}>{r.group}</td>
                    <td style={{ padding: 8, textAlign: "right" }}>{r.personal.toLocaleString("id-ID")}</td>
                    <td style={{ padding: 8, textAlign: "right" }}>+{share.toLocaleString("id-ID")}</td>
                    <td style={{ padding: 8, textAlign: "right", fontWeight: 700 }}>{(r.personal + share).toLocaleString("id-ID")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setWlmSent(v => !v)}
              style={{
                padding: "10px 18px",
                borderRadius: 10,
                border: 0,
                background: wlmSent ? "#975700" : "#CC3206",
                color: "#FFFFFF",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {wlmSent ? "Urungkan kiriman WLM" : "Kirim ke WLM (contoh)"}
            </button>
            <span>{wlmSent ? "Terkirim (simulasi lokal sebelum migrasi 202612190003)" : "Belum dikirim"}</span>
          </div>
        </section>
      )}
    </div>
  );
}
