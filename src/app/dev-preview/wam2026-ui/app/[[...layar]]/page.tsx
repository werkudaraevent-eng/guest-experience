import { LayarApp } from "@/components/wam2026-ui/shell";

export const dynamic = "force-dynamic";

/** Semua layar HP lewat satu rute; layar dipilih dari registri area (components/wam2026-ui/layar). */
export default function WamUiAppPage() {
  return <LayarApp />;
}
