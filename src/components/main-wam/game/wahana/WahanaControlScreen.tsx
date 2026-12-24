"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Pill, Switch, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { mainWamApi } from "@/lib/routes";
import type { WahanaControlInput, WahanaControlView } from "@/lib/main-wam/wahana";
import css from "../game.module.css";
import wcss from "./wahana.module.css";

const WIB = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
const clock = (iso: string) => WIB.format(new Date(iso)).replace(":", ".");

/** Kendali panitia Wahana Jatim Park 1: foto yang menunggu tinjauan (Sah atau Tolak) dan saklar Aktif/Nonaktif per wahana. */
export function WahanaControlScreen({ initial }: { initial: WahanaControlView }) {
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  async function send(input: WahanaControlInput, key: string) {
    setBusy(key);
    try {
      const { data, message } = await mwRequest<WahanaControlView>(mainWamApi.wahanaControl, { method: "POST", json: input });
      setView(data);
      toast.show({ text: message, tone: input.action === "tinjau" && input.status === "sah" ? "success" : "info" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  function toggle(id: string, name: string, next: boolean) {
    if (view.sample) {
      setView(prev => ({ ...prev, rides: prev.rides.map(r => r.id === id ? { ...r, active: next } : r) }));
      toast.show({ text: `${name} ${next ? "diaktifkan" : "dinonaktifkan"}`, tone: "info" });
      return;
    }
    void send({ action: "aktif", rideId: id, active: next }, `ride-${id}`);
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        {!view.sample && (
          <section className={css.stack} aria-label="Foto menunggu tinjauan">
            <div className={css.row}>
              <p className={css.kicker}>Menunggu tinjauan</p>
              <Pill tone={view.queue.length ? "warning" : "neutral"}>{`${view.queue.length} foto`}</Pill>
            </div>
            {!view.queue.length && <p className={css.body}>Belum ada foto wahana yang perlu ditinjau.</p>}
            {view.queue.map(item => (
              <div key={item.id} className={css.card}>
                {item.photoUrl ? (
                  // A private photo behind a short-lived storage address: a plain <img>.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={wcss.photo} src={item.photoUrl} alt={`Foto ${item.riderName} di ${item.rideName}`} decoding="async" />
                ) : (
                  <Banner tone="warning">Foto belum dapat dibuka. Muat ulang halaman.</Banner>
                )}
                <div className={css.row}>
                  <div>
                    <p className={css.rideName}>{item.rideName}</p>
                    <p className={css.rideMeta}>{item.groupLabel} · +{item.points} poin</p>
                    <p className={css.rideMeta}>
                      {[item.riderName, item.photographerName && item.photographerName !== item.riderName ? `difoto ${item.photographerName}` : "", clock(item.at)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
                <div className={css.rowWrap}>
                  <Button icon={<Check />} loading={busy === `sah-${item.id}`} disabled={!!busy}
                    onClick={() => void send({ action: "tinjau", submissionId: item.id, status: "sah" }, `sah-${item.id}`)}>
                    Sah
                  </Button>
                  <Button variant="secondary" icon={<X />} loading={busy === `tolak-${item.id}`} disabled={!!busy}
                    onClick={() => void send({ action: "tinjau", submissionId: item.id, status: "ditolak" }, `tolak-${item.id}`)}>
                    Tolak
                  </Button>
                </div>
              </div>
            ))}
          </section>
        )}

        <p className={css.body}>Matikan wahana bila sedang antre panjang atau tutup. Status perawatan tidak ditampilkan ke peserta.</p>
        {!view.rides.length && <p className={css.body}>Daftar wahana belum disiapkan. Tambahkan dari Admin WAM, menu Game dan WLM.</p>}
        {view.rides.map(r => (
          <div key={r.id} className={css.card}>
            <div className={css.row}>
              <div>
                <p className={css.rideName}>{r.name}</p>
                <p className={css.rideMeta}>{r.tier} · +{r.points} poin{r.reserve ? " · Cadangan" : ""}</p>
              </div>
              <div className={css.rowWrap}>
                <Pill tone={r.active ? "success" : "neutral"}>{r.active ? "Aktif" : "Mati"}</Pill>
                <Switch
                  checked={r.active}
                  label={`Aktifkan ${r.name}`}
                  disabled={busy === `ride-${r.id}`}
                  onChange={next => toggle(r.id, r.name, next)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </ScreenContent>
  );
}
