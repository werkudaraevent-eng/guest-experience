"use client";

import { PemantauAdmin } from "@/components/admin/wam-acara/pemantau/PemantauAdmin";
import { partsOf, type ContentRow, type PemantauData, type PersonDetail } from "@/lib/main-wam/admin/pemantau";

/* Made-up people and numbers. */
const GROUPS = [{ id: "g1", name: "OPUS" }, { id: "g2", name: "NEON" }];
const AT = "2027-01-06T20:15:00+07:00";
const PEOPLE = [["Contoh Satu", "Contoh Dept A", "g1", 60, 25, 100, 35, 15, 30, 30, 0], ["Contoh Dua", "Contoh Dept B", "g2", 0, 40, 40, 0, 5, 12, 30, 0], ["Contoh Tiga", "Contoh Dept A", "g1", 0, 25, 0, 0, 0, 0, 0, 10], ["Contoh Empat", "Contoh Dept C", null, 0, 0, 0, 0, 0, 0, 0, 0]] as const;
const who = (index: number) => { const [person, , groupId] = PEOPLE[index]; return { personId: `p${index}`, person, groupId, group: GROUPS.find(group => group.id === groupId)?.name ?? null }; };
const CONTENT: ContentRow[] = [
  { key: "foto:1", kind: "timeline", ...who(0), title: "", text: "Terima kasih teman-teman satu kelompok, hari ini seru sekali.", at: "2027-01-06T19:40:00+07:00", state: "tampil", photo: true, points: 65, bonus: 35, check: { verdict: "berkualitas", face: true, spam: 2, ai: 5, reason: "Foto bersama yang jelas dengan caption yang sesuai.", at: "2027-01-06T19:40:09+07:00" } },
  { key: "foto:3", kind: "timeline", ...who(1), title: "", text: "Seru", at: "2027-01-06T19:32:00+07:00", state: "tampil", photo: true, points: 0, held: 20, check: { verdict: "spam", spam: 94, ai: 3, reason: "Foto yang sama sudah dikirim dua kali dalam 10 menit terakhir.", at: "2027-01-06T19:32:08+07:00" } },
  { key: "foto:4", kind: "timeline", ...who(2), title: "", text: "Malam di Kota Batu", at: "2027-01-06T19:20:00+07:00", state: "tampil", photo: true, points: 5, check: { verdict: "ragu", face: false, bonus: 30, spam: 5, ai: 72, reason: "Cahaya dan tekstur terasa seperti gambar AI, tetapi tidak ada bukti yang jelas.", at: "2027-01-06T19:20:07+07:00" } },
  { key: "bns:1", kind: "bns", ...who(1), title: "Contoh wahana pertama", text: "", at: "2027-01-06T19:10:00+07:00", state: "menunggu", photo: true, points: 0, team: true },
  { key: "komentar:1", kind: "komentar", ...who(2), title: "", text: "Keren!", at: "2027-01-06T18:50:00+07:00", state: "disembunyikan", photo: false, points: null, on: "foto:1", hidden: { by: "Contoh Panitia", at: "2027-01-06T19:00:00+07:00", reason: "Spam" } },
  { key: "misi:1", kind: "misi", ...who(0), title: "Contoh misi mandiri", text: "", at: "2027-01-06T10:05:00+07:00", state: "tampil", photo: true, points: 60 },
  { key: "foto:2", kind: "instan", ...who(1), title: "", text: "", at: "2027-01-05T09:00:00+07:00", state: "tampil", photo: true, points: 5 },
];
const data = (empty: boolean): PemantauData => ({
  at: AT, groups: GROUPS, missing: [], content: empty ? [] : CONTENT,
  people: PEOPLE.map(([name, department, groupId, misi, share, momen, gratitude, instan, interaksi, karbon, manual], index) => {
    const kinds = { misi, momen, gratitude, instan, interaksi, karbon, manual };
    const total = Object.values(kinds).reduce<number>((sum, points) => sum + points, share);
    const own = CONTENT.filter(row => row.personId === `p${index}`);
    return { id: `p${index}`, name, department, groupId, group: GROUPS.find(group => group.id === groupId)?.name ?? null, total: empty ? 0 : total, parts: partsOf(empty ? undefined : { points: total, missions: 0, misiPoints: misi, groupShare: share, kinds }), content: empty ? 0 : own.length, lastAt: empty ? null : own[0]?.at ?? null };
  }),
});
const DETAIL: PersonDetail = {
  total: 80, games: [{ id: "g", at: "2027-01-05T09:30:00+07:00", game: "Guess the Spot", detail: "Level 2, tebakan benar, 41 detik", points: 95, practice: false }],
  lines: [
    { id: "a", at: null, source: "Misi kelompok", detail: "Bagian rata dari poin misi kelompok, dibagi 10 anggota", points: 25, photoKey: null },
    { id: "b", at: "2027-01-06T19:40:00+07:00", source: "Bonus syukur", detail: "Terima kasih teman-teman satu kelompok, hari ini seru sekali.", points: 35, photoKey: null },
    { id: "c", at: "2027-01-06T19:40:00+07:00", source: "Timeline", detail: "Terima kasih teman-teman satu kelompok, hari ini seru sekali.", points: 20, photoKey: null },
  ],
};
const sample = () => DETAIL;

export const PemantauPreview = ({ empty }: { empty: boolean }) => <PemantauAdmin initial={data(empty)} sample={sample} />;
