"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, Clock, MailOpen, MapPin, Shirt } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, useToast } from "@/components/main-wam/ui";
import css from "../v2.module.css";

/** Undangan Award Night (FigCraft B8): amplop maroon segel emas lalu kartu undangan nama lengkap. */
export function AwardNightScreen({ fullName, venue }: { fullName: string; venue: string }) {
  const [opened, setOpened] = useState(false);
  const [status, setStatus] = useState<"belum" | "hadir" | "menyesuaikan">("belum");
  const toast = useToast();

  function confirm(next: "hadir" | "menyesuaikan") {
    setStatus(next);
    toast.show({ text: next === "hadir" ? "Kehadiran dikonfirmasi" : "Catatan penyesuaian dicatat", tone: "success" });
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        {!opened ? (
          <section className={css.envelope} aria-label="Amplop undangan Award Night">
            <span className={css.kickerOnDark}>UNDANGAN RESMI</span>
            <h2 className={css.title}>Award Night</h2>
            <div className={css.seal} aria-hidden>26</div>
            <p className={css.bodyOnDark}>Kepada: {fullName}</p>
            <Button variant="secondary" icon={<MailOpen />} onClick={() => setOpened(true)}>
              Buka undangan
            </Button>
          </section>
        ) : (
          <section className={`${css.heroCard} ${css.heroGold}`}>
            <span className={css.kickerFoil}>SHAPING TOMORROW · AWARD NIGHT</span>
            <h2 className={css.title}>{fullName}</h2>
            <p className={css.body}>Dengan hangat mengundangmu hadir pada malam apresiasi dan penentuan juara WAM 2026.</p>
            <div className={css.stack}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CalendarDays size={18} aria-hidden />
                <span>Kamis, 7 Januari 2027</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={18} aria-hidden />
                <span>Pukul 18.00 WIB</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <MapPin size={18} aria-hidden />
                <span>{venue}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Shirt size={18} aria-hidden />
                <span>Dress code: Wastra Couture (menunggu detail final)</span>
              </div>
            </div>
            {status !== "belum" && (
              <Banner tone={status === "hadir" ? "success" : "warning"} icon={<CheckCircle2 />}>
                {status === "hadir" ? "Kamu sudah mengonfirmasi hadir." : "Kamu menandai perlu penyesuaian jadwal."}
              </Banner>
            )}
            <div className={css.wrapNav}>
              <Button onClick={() => confirm("hadir")}>Hadir</Button>
              <Button variant="secondary" onClick={() => confirm("menyesuaikan")}>Perlu menyesuaikan</Button>
            </div>
            <Banner tone="info">Draf undangan sementara. Desain VIP bertema Wastra Couture menunggu referensi final.</Banner>
          </section>
        )}
      </div>
    </ScreenContent>
  );
}
