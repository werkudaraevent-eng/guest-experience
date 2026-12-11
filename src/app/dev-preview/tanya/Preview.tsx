"use client";

import { TanyaData, type Turn } from "@/components/pra-wam/tanya/TanyaData";

/** Made-up conversation and answer, so the screen can be looked at without a model or a server. */
const sample: Turn[] = [
  { role: "user", text: "Departemen mana yang kehadirannya paling rendah?" },
  { role: "assistant", text: "Dari forum yang sudah berjalan, kehadiran paling rendah ada di Finance: 5 dari 9 orang hadir (56%).\n\nDi bawahnya ada Sales dengan 11 dari 18 (61%). Departemen lain di atas 70%.", sources: ["Ringkasan WAM", "Kehadiran per departemen"] },
  { role: "user", text: "Siapa yang menjawab suka olahraga di kuesioner?" },
  { role: "assistant", text: "Tiga orang yang jawabannya boleh dibaca BOD menyebut olahraga:\n- Ayu Lestari (Comms): suka lari pagi\n- Bima Pratama (Sales): main futsal tiap Jumat\n- Citra Dewi (Finance): yoga\n\nJawaban yang ditandai khusus panitia atau Rahasia tidak ikut dibaca.", sources: ["Jawaban kuesioner per orang"] },
];
const canned = (question: string) => new Promise<{ answer: string; sources: string[] }>(resolve => setTimeout(() => resolve({
  answer: question.toLowerCase().includes("piala") ? "Datanya tidak ada di WAM." : "Ini jawaban contoh dari prototipe. Di aplikasi sungguhan jawabannya datang dari data WAM.",
  sources: question.toLowerCase().includes("piala") ? [] : ["Ringkasan WAM"],
}), 1500));

export function Preview({ empty }: { empty: boolean }) {
  return <TanyaData initial={empty ? [] : sample} answerWith={canned} />;
}
