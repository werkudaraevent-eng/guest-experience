"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import {
  MBTI_SUMMARY,
  MBTI_TYPES,
  SAMPLE_ADMIN_PARTICIPANTS,
  mbtiGroupOf,
  type AdminParticipantRow,
  type MbtiGroup,
} from "@/lib/main-wam/admin/sample-admin-v2";
import { mainWamAdminApi } from "@/lib/routes";
import css from "../game/game-admin.module.css";

const GROUPS = ["Semua", "OPUS", "HAIKU", "CARBON", "NEON", "ASTRA", "LUNA", "Intern"] as const;
const MBTI_GROUPS: ("Semua" | MbtiGroup)[] = ["Semua", "Analis", "Diplomat", "Penjaga", "Penjelajah"];

export function PesertaMbtiAdmin({ initial = SAMPLE_ADMIN_PARTICIPANTS, preview = false }: {
  initial?: AdminParticipantRow[];
  preview?: boolean;
}) {
  const [rows, setRows] = useState<AdminParticipantRow[]>(initial);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("Semua");
  const [mbtiGroupFilter, setMbtiGroupFilter] = useState<"Semua" | MbtiGroup>("Semua");
  const [openId, setOpenId] = useState<string | null>(initial[0]?.id ?? null);
  const [notice, setNotice] = useState("");

  const stats = useMemo(() => {
    const total = rows.length;
    const mbtiFilled = rows.filter(r => Boolean(r.mbti)).length;
    const qDone = rows.filter(r => r.questionnaireDone).length;
    const byGroup: Record<MbtiGroup, number> = { Analis: 0, Diplomat: 0, Penjaga: 0, Penjelajah: 0 };
    for (const r of rows) {
      const g = mbtiGroupOf(r.mbti);
      if (g) byGroup[g] += 1;
    }
    return { total, mbtiFilled, qDone, byGroup };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(r => {
      if (groupFilter === "Intern" && r.role !== "Intern") return false;
      if (groupFilter !== "Semua" && groupFilter !== "Intern" && r.groupName !== groupFilter) return false;
      if (mbtiGroupFilter !== "Semua" && mbtiGroupOf(r.mbti) !== mbtiGroupFilter) return false;
      if (!q) return true;
      return r.fullName.toLowerCase().includes(q) || r.department.toLowerCase().includes(q) || (r.mbti ?? "").toLowerCase().includes(q);
    });
  }, [rows, query, groupFilter, mbtiGroupFilter]);

  async function updateMbti(row: AdminParticipantRow, nextMbti: string) {
    const value = nextMbti || null;
    setRows(prev => prev.map(item => (item.id === row.id ? { ...item, mbti: value } : item)));
    setNotice(`MBTI ${row.fullName} diperbarui menjadi ${value ?? "kosong"}.`);
    if (preview) return;
    try {
      await fetch(mainWamAdminApi.participants, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: row.id, mbti: value }),
      });
    } catch {
      // Tetap diperbarui di state lokal bila tabel belum dimigrasi.
    }
  }

  return (
    <div className={css.wrap}>
      <div className={css.formGrid}>
        <div className={css.card}>
          <span className={css.subText}>Total peserta</span>
          <strong style={{ fontSize: 24 }}>{stats.total}</strong>
        </div>
        <div className={css.card}>
          <span className={css.subText}>MBTI terisi</span>
          <strong style={{ fontSize: 24 }}>{stats.mbtiFilled} / {stats.total}</strong>
        </div>
        <div className={css.card}>
          <span className={css.subText}>Kuesioner lengkap</span>
          <strong style={{ fontSize: 24 }}>{stats.qDone} / {stats.total}</strong>
        </div>
        <div className={css.card}>
          <span className={css.subText}>Sebaran tipe MBTI</span>
          <span className={css.cardSub}>
            Analis {stats.byGroup.Analis} · Diplomat {stats.byGroup.Diplomat} · Penjaga {stats.byGroup.Penjaga} · Penjelajah {stats.byGroup.Penjelajah}
          </span>
        </div>
      </div>

      {notice && <div className={css.statusNote} role="status">{notice}</div>}

      <div className={css.card}>
        <div className={css.formGrid}>
          <label className={css.field}>
            Cari nama, departemen, atau MBTI
            <div style={{ position: "relative" }}>
              <input
                className={css.input}
                style={{ width: "100%", paddingLeft: 34 }}
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Contoh: Rani atau ENFP"
              />
              <Search size={15} aria-hidden style={{ position: "absolute", left: 11, top: 12, color: "#6A5B53" }} />
            </div>
          </label>
          <label className={css.field}>
            Filter kelompok
            <select className={css.select} value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
              {GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label className={css.field}>
            Filter grup MBTI
            <select className={css.select} value={mbtiGroupFilter} onChange={e => setMbtiGroupFilter(e.target.value as "Semua" | MbtiGroup)}>
              {MBTI_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <p className={css.subText}>Data kuesioner dan MBTI untuk Admin dan BOD: bahan pembagian kelompok, kamar, dan tempat duduk. Data kesehatan tidak ditampilkan.</p>
      </div>

      <div className={css.tableWrap}>
        <table className={css.table}>
          <thead>
            <tr>
              <th>Nama &amp; Departemen</th>
              <th>Kelompok</th>
              <th>MBTI</th>
              <th>Kuesioner</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(row => {
              const expanded = openId === row.id;
              const group = mbtiGroupOf(row.mbti);
              return [
                <tr key={row.id}>
                  <td>
                    <div className={css.bold}>{row.fullName}</div>
                    <div className={css.subText}>{row.department} · {row.role}{row.shirtSize ? ` · Kaos ${row.shirtSize}` : ""}</div>
                  </td>
                  <td><span className={css.pillNeutral}>{row.groupName ?? (row.role === "Intern" ? "Di luar kelompok" : "Belum ada")}</span></td>
                  <td>
                    <select
                      className={css.select}
                      aria-label={`MBTI ${row.fullName}`}
                      value={row.mbti ?? ""}
                      onChange={e => void updateMbti(row, e.target.value)}
                    >
                      <option value="">Belum diisi</option>
                      {MBTI_TYPES.map(code => <option key={code} value={code}>{code}</option>)}
                    </select>
                  </td>
                  <td>
                    <span className={row.questionnaireDone ? css.pillOk : css.pillWarn}>
                      {row.questionnaireDone ? "Lengkap" : "Belum selesai"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={css.secondaryBtn}
                      aria-expanded={expanded}
                      onClick={() => setOpenId(expanded ? null : row.id)}
                    >
                      {expanded ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
                      {expanded ? "Tutup" : "Lihat"}
                    </button>
                  </td>
                </tr>,
                expanded && (
                  <tr key={`${row.id}-detail`}>
                    <td colSpan={5} style={{ background: "#FBF6EF" }}>
                      <div className={css.wrap} style={{ gap: 10 }}>
                        <div>
                          <div className={css.bold}>
                            Profil MBTI: {row.mbti ?? "Belum ada"} {group ? `(${group})` : ""}
                          </div>
                          <div className={css.cardSub}>
                            {row.mbti ? (MBTI_SUMMARY[row.mbti] ?? "Deskripsi belum tersedia.") : "Tipe MBTI belum diisi."}
                          </div>
                          {row.dietNote && <div className={css.subText}>Catatan makanan: {row.dietNote}</div>}
                        </div>
                        {[undefined, "Kamar", "Kelompok & tempat duduk", "Logistik"].map(section => {
                          const items = row.answers.filter(ans => ans.group === section);
                          if (!items.length) return null;
                          return (
                            <div key={section ?? "profil"} className={css.wrap} style={{ gap: 6 }}>
                              {section && <div className={css.bold}>{section}</div>}
                              <div className={css.formGrid}>
                                {items.map(ans => (
                                  <div key={ans.question} className={css.card} style={{ padding: "10px 14px" }}>
                                    <span className={css.subText}>{ans.question}</span>
                                    <span style={{ fontSize: 13 }}>{ans.answer}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ),
              ];
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={5} className={css.subText}>Tidak ada peserta yang sesuai dengan filter pencarian.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
