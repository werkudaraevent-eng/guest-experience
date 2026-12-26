"use client";

import { useEffect, useState } from "react";
import { Clock, Lock, MapPinned, Play } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, EmptyState, Pill, useToast } from "@/components/main-wam/ui";
import { GTS_EXTRA_MINUTES, type GtsControlInput, type GtsControlSession, type GtsControlView } from "@/lib/main-wam/gts";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import css from "../game.module.css";

type Shown = "belum" | "dibuka" | "selesai";
const people = (s: GtsControlSession) => s.levels.some(l => l.person);
const shownStatus = (s: GtsControlSession): Shown => (s.open ? "dibuka" : s.status === "belum" ? "belum" : "selesai");

/** Kendali panitia Guess the Spot dan Guess the Person: Buka 1 jam, +15 menit, Tutup dan simpan, lihat 5 slot foto dan progres kelompok per sesi. */
export function GtsControlScreen({ initial }: { initial: GtsControlView }) {
  const [view, setView] = useState<GtsControlView>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  // Progres kelompok diperbarui tiap 30 detik selama layar terlihat.
  useEffect(() => {
    if (view.sample || !view.migrated) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<GtsControlView>(mainWamApi.gtsControl).then(({ data }) => setView(data)).catch(() => undefined);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [view.sample, view.migrated]);

  /** Mode demo: hanya layar yang berubah. */
  function sampleAct(input: GtsControlInput, title: string) {
    setView(prev => ({
      ...prev,
      sessions: prev.sessions.map(s => {
        if (s.id !== input.id) return s;
        if (input.action === "buka") return { ...s, status: "dibuka", open: true };
        if (input.action === "tutup") return { ...s, status: "selesai", open: false };
        return s;
      }),
    }));
    const text = input.action === "buka" ? `${title} dibuka 1 jam` : input.action === "tutup" ? `${title} ditutup` : `Ditambah ${GTS_EXTRA_MINUTES} menit`;
    toast.show({ text, tone: input.action === "tambah" ? "info" : "success" });
  }

  async function act(input: GtsControlInput, title: string) {
    if (view.sample) { sampleAct(input, title); return; }
    setBusy(input.id);
    try {
      const { data, message } = await mwRequest<GtsControlView>(mainWamApi.gtsControl, { method: "PUT", json: input });
      setView(data);
      toast.show({ text: message, tone: input.action === "tambah" ? "info" : "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        <Banner tone="info">Perubahan slot dan foto dilakukan di Admin WAM 2026 → Game &amp; WLM.</Banner>
        {view.sample && <Banner tone="warning">Mode demo · data contoh. Perubahan tidak disimpan.</Banner>}
        {!view.migrated && <Banner tone="warning">Game di kereta menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
        {view.migrated && view.sessions.length === 0 && (
          <section className={css.card}>
            <EmptyState icon={MapPinned} size="s" headingLevel={3} title="Belum ada game">
              Tambahkan game dan slot foto di Admin WAM 2026 → Game &amp; WLM.
            </EmptyState>
          </section>
        )}
        {view.sessions.map(s => {
          const st = shownStatus(s);
          const working = busy === s.id;
          return (
            <section key={s.id} className={css.card}>
              <div className={css.row}>
                <h2 className={css.heading}>{s.title}</h2>
                <Pill tone={st === "dibuka" ? "success" : st === "selesai" ? "neutral" : "warning"}>
                  {st === "dibuka" ? "Dibuka" : st === "selesai" ? "Selesai" : "Belum"}
                </Pill>
              </div>
              <p className={css.body}>Jendela: {s.window || "belum dibuka"}</p>
              {people(s) && <p className={css.body}>Peserta mengetik nama orang di foto, AI menilai ejaannya. Slot kosong tidak tampil ke peserta.</p>}
              <div className={css.rowWrap}>
                {st !== "dibuka" && (
                  <Button size="m" icon={<Play />} disabled={working} onClick={() => { void act({ id: s.id, action: "buka" }, s.title); }}>
                    Buka 1 jam
                  </Button>
                )}
                {st === "dibuka" && (
                  <>
                    <Button size="m" variant="secondary" icon={<Clock />} disabled={working} onClick={() => { void act({ id: s.id, action: "tambah" }, s.title); }}>
                      +15 menit
                    </Button>
                    <Button size="m" variant="danger-outline" icon={<Lock />} disabled={working} onClick={() => { void act({ id: s.id, action: "tutup" }, s.title); }}>
                      Tutup dan simpan
                    </Button>
                  </>
                )}
              </div>
              <p className={css.kicker}>{s.levels.length} SLOT FOTO (BACA SAJA)</p>
              {s.levels.map(l => (
                <div key={l.level} className={css.row}>
                  <span className={css.body}>{l.label} · {l.grid}×{l.grid}</span>
                  <span className={css.body}>{l.spot ? (l.hasPhoto ? l.spot : `${l.spot} · foto belum ada`) : people(s) ? "Kosong" : "Spot belum dipilih"}</span>
                </div>
              ))}
              <p className={css.kicker}>PROGRES KELOMPOK</p>
              {s.groups.length === 0 && <p className={css.body}>Kelompok belum disusun.</p>}
              {s.groups.map(g => (
                <div key={g.id} className={css.row}>
                  <span className={css.body}>{g.number} · {g.name} · {g.players} dari {g.members} orang main</span>
                  <span className={css.body}>{g.levelsDone} tingkat · {g.points} poin</span>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </ScreenContent>
  );
}
