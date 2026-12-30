"use client";

import { noteChange } from "@/lib/main-wam/changes";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, SwitchRow, useToast } from "@/components/main-wam/ui";
import { useServerState } from "./api";

/**
 * Saklar panitia untuk menampilkan atau menyembunyikan peringkat di seluruh dashboard peserta
 * (Beranda, Misi, dan Klasemen). Menyimpan ke `mw_mission_settings.leaderboard_open`.
 */
export function RankingSwitch({ initial }: { initial: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useServerState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    if (busy) return;
    const prev = open;
    setOpen(next);
    setBusy(true);
    noteChange("PUT");
    try {
      const response = await fetch("/api/wam/acara/kelola/peringkat", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ open: next }),
      });
      noteChange("PUT");
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; data?: { open?: boolean } } | null;
      if (!response.ok || !payload?.ok) {
        setOpen(prev);
        toast.show({ text: payload?.message || "Gagal menyimpan status peringkat.", tone: "error" });
        return;
      }
      setOpen(payload.data?.open ?? next);
      toast.show({
        text: next ? "Peringkat ditampilkan ke peserta." : "Peringkat disembunyikan dari peserta.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setOpen(prev);
      toast.show({ text: "Koneksi gagal. Status peringkat belum berubah.", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-label="Pengaturan tampilkan peringkat">
      <SwitchRow
        title="Tampilkan peringkat ke peserta"
        sub={open
          ? "Aktif: tampil di Beranda, Misi, dan Klasemen"
          : "Mati: disembunyikan dari peserta (BOD dan panitia tetap bisa melihat)"}
        checked={open}
        onChange={next => { void toggle(next); }}
        disabled={busy}
      />
    </Card>
  );
}
