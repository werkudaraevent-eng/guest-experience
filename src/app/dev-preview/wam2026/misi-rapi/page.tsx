import { notFound } from "next/navigation";
// The theme first (its reset), then the shell, as acara/layout.tsx and (app)/layout.tsx load them.
import { LangProvider } from "@/components/main-wam/i18n";
import { MainWamTheme } from "@/components/main-wam/theme";
import { MainWamShell } from "@/components/main-wam/shell";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";
import { mainWamScreen } from "@/lib/main-wam/screen";
import { mainWamPath } from "@/lib/routes";
import { MisiRapi, PanduanRapi, RincianRapi } from "./MisiRapi";

export const dynamic = "force-dynamic";

/**
 * Usulan tampilan Misi yang lebih tenang (25 Des 2026), belum dipasang di aplikasi; data contoh, 404 di produksi:
 * ?layar=misi|panduan|rincian  &tab=mandiri  &baris=judul (baris misi tanpa kalimat penjelas).
 */
export default async function PreviewMisiRapi({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { layar, tab, baris } = await searchParams;
  const panduan = layar === "panduan", rincian = layar === "rincian";
  const screen = mainWamScreen(panduan || rincian ? mainWamPath.pointGuide : mainWamPath.missions, "id");
  const title = panduan ? "Panduan misi" : rincian ? "Rincian poin" : null;
  return <MainWamTheme mode="light">
    <LangProvider lang="id">
      <MainWamShell screen={screen && title ? { ...screen, title } : screen} unread={0}>
        {panduan ? <PanduanRapi rules={DEFAULT_POINT_RULES} />
          : rincian ? <RincianRapi />
            : <MisiRapi awal={tab === "mandiri" ? "mandiri" : "kelompok"} denganKeterangan={baris !== "judul"} />}
      </MainWamShell>
    </LangProvider>
  </MainWamTheme>;
}
