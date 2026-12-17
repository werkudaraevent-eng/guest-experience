import { notFound } from "next/navigation";
import { WamFrame } from "@/components/pra-wam/WamFrame";
import { Preview } from "./Preview";

export const dynamic = "force-dynamic";

/**
 * Pilih ukuran kaos (17 Des 2026), inside the app's frame with a made-up participant, nothing stored.
 * ?terpilih=M starts with M already saved; ?gagal=1 makes every save fail (the error state);
 * ?tutup=1 shows the page once the window is closed (with ?terpilih it shows that size, without it the closed message);
 * &tema=terang for the light theme.
 */
export default async function DevShirtSizePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { terpilih, gagal, tema, tutup } = await searchParams;
  return <div data-wam-look="dream" data-wam-theme={tema === "terang" ? "light" : "dark"}>
    <WamFrame member={{ id: "dev-peserta", name: "Dewi Contoh", nickname: "Dewi", department: "Marketing", roles: [], photo: null }} unread={0} waiting={0} phaseLabel="WAM">
      <Preview initial={terpilih ?? null} fail={gagal === "1"} closed={tutup === "1"} />
    </WamFrame>
  </div>;
}
