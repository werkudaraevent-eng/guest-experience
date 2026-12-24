import { notFound } from "next/navigation";
import { VoteTvScreen, type VoteTvData, type VoteTvTahap } from "@/components/main-wam/layar/vote/VoteTvScreen";
import { MainWamTheme } from "@/components/main-wam/theme";

export const dynamic = "force-dynamic";
export const metadata = { title: "Layar TV Vote · prototipe", robots: { index: false } };

/*
 * Prototipe layar TV Vote dengan data contoh, tanpa masuk, 404 di production. ?tahap=buka (suara masuk
 * bertambah, default), ?tahap=tutup (menghitung), ?tahap=hasil (tiga juara tanpa nilai). Belum tersambung
 * ke API atau database.
 */

const TEAMS = [["OPUS", 10], ["HAIKU", 10], ["CARBON", 10], ["NEON", 10], ["ASTRA", 10], ["LUNA", 10]] as const;

const SAMPLE: VoteTvData = {
  kind: "Vote umum",
  title: "Kostum terbaik",
  description: "Pilih kostum paling kreatif malam Award Night.",
  session: { index: 1, total: 3 },
  optionNoun: "tim",
  options: TEAMS.map(([name], i) => ({ id: `g${i + 1}`, name: `Tim ${name}`, group: i + 1 })),
  voters: 41,
  totalVoters: 60,
  teams: TEAMS.map(([name, members], i) => ({ number: i + 1, name, members, voted: [8, 7, 6, 7, 5, 8][i] })),
  bod: { done: 2, total: 3 },
  secondsLeft: 252,
  closedAt: "20.41",
  winners: ["g4", "g1", "g6"],
};

const CLOSED: Partial<VoteTvData> = {
  voters: 56,
  teams: TEAMS.map(([name, members], i) => ({ number: i + 1, name, members, voted: [10, 9, 9, 10, 8, 10][i] })),
  bod: { done: 3, total: 3 },
};

const TAHAP: VoteTvTahap[] = ["buka", "tutup", "hasil"];

export default async function DevVoteTv({ searchParams }: { searchParams: Promise<{ tahap?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const tahap = TAHAP.find(value => value === params.tahap) ?? "buka";
  const data = tahap === "buka" ? SAMPLE : { ...SAMPLE, ...CLOSED };
  return (
    <MainWamTheme mode="dark">
      <VoteTvScreen key={tahap} tahap={tahap} data={data} />
    </MainWamTheme>
  );
}
