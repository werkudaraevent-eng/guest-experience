import Link from "next/link";
import { headers } from "next/headers";
import { ADMIN_PATH_HEADER } from "@/lib/admin-access";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ButtonLink, Notice } from "@/components/ui";
import styles from "@/components/admin/admin.module.css";
import shell from "./shell.module.css";

/**
 * The admin's plain page frame, for the pages outside the side menu. Since 2 Dec 2026 Beranda
 * (AdminHomeFrame) and an event's pages (EventFrame) sit in the side menu; every other page using
 * this frame has a small "← Beranda" here. `bare` (login, setup) keeps the Werkudara mark.
 * `wide` gives pages with a side preview (the editor) more room than the usual reading width.
 */
export async function AdminShell({ children, bare = false, wide = false }: { children: ReactNode; bare?: boolean; wide?: boolean }) {
  let path: string | null = null;
  try { path = (await headers()).get(ADMIN_PATH_HEADER); } catch { /* outside a request: show the way back */ }
  const clean = path?.split(/[?#]/)[0] ?? "";
  const onHome = /^\/admin\/?$/.test(clean);
  const onEvent = /^\/admin\/acara\//.test(clean);
  return <div className={styles.shell}>
    {bare && <header className={styles.header}>
      <div className={`container ${styles.headerInner} ${shell.inner}`}>
        <Link href="/admin" className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/werkudara_icon.png" alt="" width={36} height={36} className={styles.logo} />
          <span><strong>Werkudara</strong><span className={styles.brandSub}>Admin pengalaman tamu</span></span>
        </Link>
      </div>
    </header>}
    {!bare && !!path && !onHome && !onEvent && <div className={`container ${shell.backRow}`}><Link href="/admin" className={shell.back}><ArrowLeft size={16} aria-hidden="true" /> Beranda</Link></div>}
    <main id="main" className={`container ${styles.main}`} style={wide ? { ["--container" as string]: "100rem" } : undefined}>{children}</main>
  </div>;
}
export function SetupNotice() {
  return <section className={styles.login}><p className="eyebrow">Pengaturan aplikasi</p><h1 className={styles.title}>Hubungkan Supabase terlebih dahulu</h1>
    <Notice>Koneksi aplikasi belum tersedia. Tidak ada acara atau jawaban yang ditampilkan sebagai data contoh.</Notice>
    <ol><li>Isi environment Supabase sesuai panduan <code>docs/setup.md</code>, lalu mulai ulang aplikasi.</li><li>Terapkan migrasi database terbaru sesuai panduan.</li></ol>
    <p>Jangan menaruh service key, password admin, atau token di kode browser.</p>
    <ButtonLink href="/admin" variant="secondary">Periksa koneksi</ButtonLink>
  </section>;
}
