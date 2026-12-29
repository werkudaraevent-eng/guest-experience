import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { TanyaAiAction, type TanyaInitial } from "@/components/main-wam/peserta/tanya/TanyaAi";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { TANYA_ROLES, type TanyaRole } from "@/lib/main-wam/tanya";
import { mainWamPath } from "@/lib/routes";
import { previewHome, previewTime, previewViewer } from "../sample";
import { AbsenStandIn } from "../standins";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pratinjau Tanya Moxy · WAM", robots: { index: false } };

/** Sample answers, short and plain as the instructions ask; the names are the sample people of the prototype. */
const SAMPLE: Record<TanyaRole, { question: string; answer: string }> = {
  peserta: {
    question: "Jam berapa kumpul untuk berangkat?",
    answer: "Kumpul Selasa, 5 Jan pukul 05.30 di Stasiun Tugu Yogyakarta, pintu selatan.\n- Kereta berangkat 06.15\n- Kursimu ada di Saya, Perjalanan, Detail kursi\nKoordinator perjalanan: Dimas.",
  },
  panitia: {
    question: "Sesi apa yang sedang berjalan?",
    answer: "Sekarang berjalan Pemaparan Strategi 2027 di Aula Utama, 09.00 sampai 11.30.\n- Absen wajib masih dibuka\n- Belum absen tampil di tab Panitia",
  },
  bod: {
    question: "Bagaimana klasemen kelompok sekarang?",
    answer: "Urutan klasemen saat ini:\n- OPUS 3.400 poin\n- NEON 3.150 poin\n- ASTRA 2.980 poin\nTiga kelompok lain di bawah 2.900 poin. Klasemen lengkap ada di menu Klasemen.",
  },
  navigator: {
    question: "Siapa PIC sesi berikutnya?",
    answer: "Sesi berikutnya Team Building di Lapangan Hotel, 13.00. PIC-nya Sari. Kontaknya ada di Detail sesi, tombol Hubungi.",
  },
};

/**
 * Tanya Moxy on Beranda with sample data, no sign-in, 404 in production: Moxy's avatar in the top bar and the sheet open (?buka=0 shows the bar only).
 * ?keadaan=kosong (starters only, the default) | jawab (one question and a short answer) | memuat | galat,
 * ?peran=peserta|panitia|bod|navigator (the starters and the sample answer), ?lang=en.
 * A question typed here gets a sample reply after a moment (no server, no AI).
 */
export default async function PreviewTanya({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = previewTime(params);
  const lang = previewLang(params);
  const role: TanyaRole = (TANYA_ROLES as readonly string[]).includes(params.peran ?? "") ? params.peran as TanyaRole : "peserta";
  const framePeran = role === "navigator" ? "peserta" : role;
  const viewer = previewViewer(framePeran);
  const sample = SAMPLE[role];
  const initial: TanyaInitial | undefined = params.keadaan === "jawab"
    ? { turns: [{ role: "user", text: sample.question }, { role: "assistant", text: sample.answer }] }
    : params.keadaan === "memuat" ? { turns: [{ role: "user", text: sample.question }], busy: true }
      : params.keadaan === "galat" ? { turns: [{ role: "user", text: sample.question }], problem: "Jawaban belum bisa dimuat. Coba lagi sebentar lagi." }
        : undefined;
  return <Frame path={mainWamPath.home} peran={framePeran} now={now} lang={lang}>
    <TanyaAiAction role={role} who={viewer.name} initial={initial} defaultOpen={params.buka !== "0"} answerWith={sampleAnswer} />
    <BerandaScreen data={previewHome(now, viewer)} serverNow={now.toISOString()} since={hhmm(now.toISOString(), lang)} live={false}
      slots={{ absen: <AbsenStandIn home /> }} />
  </Frame>;
}

/** The prototype's reply to anything typed: a fixed sample after 0,9 s. */
async function sampleAnswer(): Promise<{ answer: string }> {
  "use server";
  await new Promise(resolve => setTimeout(resolve, 900));
  return { answer: "Contoh jawaban pratinjau. Di aplikasi, jawabannya diambil dari data WAM yang boleh kamu lihat." };
}
