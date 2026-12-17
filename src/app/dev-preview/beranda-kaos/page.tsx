import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import { QuestionnaireCard, ShirtCard } from "@/components/pra-wam/BerandaCards";
import { ShirtProfileRow } from "@/components/pra-wam/ShirtProfileRow";
import type { ShirtState } from "@/lib/pra-wam/shirt-size";
import akun from "@/components/pra-wam/akun.module.css";
import { praWamPath } from "@/lib/routes";
import own from "@/components/pra-wam/desktop/home.module.css";

export const dynamic = "force-dynamic";

/**
 * Beranda's Ukuran kaos card (17 Des 2026) next to the questionnaire card, made-up person, nothing stored.
 * ?terpilih=L shows the card once the size is chosen; ?jendela=buka|tutup|mati|belum the state of the window
 * (open by default); &tema=terang for the light theme. Under the cards, the same size as Profil shows it.
 */
export default async function DevBerandaShirtPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { terpilih, tema, jendela } = await searchParams;
  const state: ShirtState = jendela === "tutup" || jendela === "mati" || jendela === "belum" ? jendela : "buka";
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-peserta", name: "Dewi Contoh", nickname: "Dewi", department: "Marketing", roles: [], photo: null }} unread={0} waiting={0} phaseLabel="WAM">
      <div className={own.home}>
        <div className={own.col}>
          <QuestionnaireCard name="Kuesioner WAM" cardText="Ceritakan dirimu supaya kartu karaktermu bisa dibuat." minutes={12} sectionsDone={2} sectionsTotal={6} done={false} closed={false} href="#" />
          <ShirtCard size={terpilih ?? null} state={state} href={praWamPath.shirt} />
          <dl className={akun.list}><ShirtProfileRow size={terpilih ?? null} state={state} href={praWamPath.shirt} /></dl>
        </div>
      </div>
    </WamFrame>
  </div>;
}
