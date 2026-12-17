import { ShirtScreen } from "@/components/pra-wam/shirt/ShirtScreen";
import { praWamPath } from "@/lib/routes";
import { requireMemberPage } from "@/lib/server/pra-wam/session";
import { myShirt } from "@/lib/server/pra-wam/shirt-size";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ukuran kaos · WAM", robots: { index: false } };

/** Ukuran kaos (17 Des 2026): everyone with an account picks a size, a BOD too; the panitia collect the sizes in Admin WAM. */
export default async function ShirtPage() {
  const member = await requireMemberPage(praWamPath.shirt);
  const mine = await myShirt(member.id);
  return <ShirtScreen initial={mine.size} state={mine.state} />;
}
