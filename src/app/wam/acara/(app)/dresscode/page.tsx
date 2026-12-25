import { DresscodeScreen } from "@/components/main-wam/peserta/dresscode/DresscodeScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dresscode · WAM", robots: { index: false } };

/** Dresscode dan bawaan (23 Dec 2026): static content (src/lib/main-wam/dresscode.ts); the gate first, open to everyone signed in. */
export default async function DresscodePage() {
  await requireMainWamPage(mainWamPath.dresscode());
  return <KeepScreen><DresscodeScreen /></KeepScreen>;
}
