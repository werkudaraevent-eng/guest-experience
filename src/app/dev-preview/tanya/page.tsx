import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import { Preview } from "./Preview";

export const dynamic = "force-dynamic";

/**
 * Tanya data (11 Des 2026) with a made-up conversation, inside the app's frame with the BoD menu. Typing a question gets a
 * canned answer after a moment (try "Siapa pemenang Piala Dunia?" for the no-data answer). ?kosong=1: the empty start,
 * with the starter questions; &tema=terang for the light theme.
 */
export default async function DevTanyaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { kosong, tema } = await searchParams;
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-bod", name: "Bima Contoh", nickname: "Bima", department: "BOD", roles: ["bod"], photo: null }} unread={0} waiting={0} phaseLabel="Pra WAM">
      <Preview empty={kosong === "1"} />
    </WamFrame>
  </div>;
}
