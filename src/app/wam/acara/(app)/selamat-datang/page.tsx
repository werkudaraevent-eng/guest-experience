import { WelcomeCardScreen } from "@/components/main-wam/peserta/selamat-datang/WelcomeCardScreen";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { mySpecial, welcomeText } from "@/lib/server/main-wam/kiriman";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kartu untukmu · WAM", robots: { index: false } };

/** Kartu selamat datang di kamar (Kiriman spesial): the person's name, then the text set in Admin WAM 2026. Interns can open it too. */
export default async function RoomWelcomePage() {
  const { viewer } = await requireMainWamPage(mainWamPath.roomWelcome);
  const [text, mine] = await Promise.all([
    welcomeText(),
    mySpecial("kamar", viewer.id).catch(() => ({ opened: false })),
  ]);
  return <WelcomeCardScreen name={viewer.name} text={text} homeHref={mainWamPath.home} opened={mine.opened} />;
}
