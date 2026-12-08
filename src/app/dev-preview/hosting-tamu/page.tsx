import { GuestInvitation } from "@/components/hosting/GuestInvitation";
import { jakarta } from "@/components/hr/font";
import hr from "@/components/hr/hr.module.css";
import { marcellus } from "@/components/tv/font";
import type { Invitation } from "@/lib/hosting/invitation";

/**
 * Prototype of a guest's own invitation (/k/<token>) with made-up data (8 Dec 2026). The buttons
 * call the real API with a made-up token, so answers are refused here: look, do not answer.
 * ?bentuk=perusahaan | panduan | rusak
 */
export const metadata = { title: "Hosting: halaman tamu", robots: { index: false } };
const base: Invitation = { guest: "Bapak Andi Contoh", mode: "orang", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", endTime: "11:30", place: "Kantor Werkudara, Limasan", host: "Dita Contoh", minisite: "lengkap" };

export default async function Page({ searchParams }: { searchParams: Promise<{ bentuk?: string }> }) {
  const shape = (await searchParams).bentuk;
  const invitation = shape === "rusak" ? null : shape === "perusahaan" ? { ...base, mode: "perusahaan" as const, guest: "PT Maju Bersama", people: 6 } : shape === "panduan" ? { ...base, minisite: "panduan" as const } : base;
  return <div className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema="terang" lang="id">
    <GuestInvitation token={"a".repeat(32)} invitation={invitation} message="Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda." />
  </div>;
}
