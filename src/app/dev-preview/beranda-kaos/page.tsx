import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import { QuestionnaireCard, ShirtCard } from "@/components/pra-wam/BerandaCards";
import { praWamPath } from "@/lib/routes";
import own from "@/components/pra-wam/desktop/home.module.css";

export const dynamic = "force-dynamic";

/**
 * Beranda's Ukuran kaos card (17 Des 2026) next to the questionnaire card, made-up person, nothing stored.
 * ?terpilih=L shows the card once the size is chosen; &tema=terang for the light theme.
 */
export default async function DevBerandaShirtPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { terpilih, tema } = await searchParams;
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-peserta", name: "Dewi Contoh", nickname: "Dewi", department: "Marketing", roles: [], photo: null }} unread={0} waiting={0} phaseLabel="WAM">
      <div className={own.home}>
        <div className={own.col}>
          <QuestionnaireCard name="Kuesioner WAM" cardText="Ceritakan dirimu supaya kartu karaktermu bisa dibuat." minutes={12} sectionsDone={2} sectionsTotal={6} done={false} closed={false} href="#" />
          <ShirtCard size={terpilih ?? null} href={praWamPath.shirt} />
        </div>
      </div>
    </WamFrame>
  </div>;
}
