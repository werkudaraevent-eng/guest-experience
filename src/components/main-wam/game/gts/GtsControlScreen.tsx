"use client";

import { useEffect, useState } from "react";
import { Clock, Compass, Lock, Play } from "lucide-react";
import { Fold, Pairs } from "@/components/main-wam/panitia/Fold";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ConfirmDialog, EmptyState, Pill, ProgressBar, useToast } from "@/components/main-wam/ui";
import { GTS_EXTRA_MINUTES, openFor, type GtsControlInput, type GtsControlSession, type GtsControlView } from "@/lib/main-wam/gts";
import type { Closing } from "@/lib/main-wam/gts-clue";
import { clock } from "@/lib/main-wam/panitia/format";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest } from "../../peserta/request";
import css from "../game.module.css";
import { GtsPlayers } from "./GtsPlayers";

type Shown = "belum" | "dibuka" | "selesai";
const people = (s: GtsControlSession) => s.levels.some(l => l.person);
/** "sampai kereta tiba jam 17.02", for the panitia only. */
const until = (closing: Closing) => (closing.arrival ? `${openFor(closing)} jam ${clock(closing.at)}` : openFor(closing));
const shownStatus = (s: GtsControlSession): Shown => (s.open ? "dibuka" : s.status === "belum" ? "belum" : "selesai");
const PILL = { belum: { tone: "warning", text: "Belum dibuka" }, dibuka: { tone: "success", text: "Dibuka" }, selesai: { tone: "neutral", text: "Selesai" } } as const;

/** What to do now, in one line. */
function hint(s: GtsControlSession, st: Shown, ready: boolean, closing: Closing): string {
  if (st === "dibuka") return s.closesAt ? `Tutup sendiri jam ${clock(s.closesAt)}. Tutup lebih awal hanya kalau perlu.` : "Tutup setelah semua peserta selesai main.";
  if (!ready) return `${people(s) ? "Belum ada orang dengan foto dan lima clue" : "Fotonya belum diisi"}, jadi belum bisa dibuka. Isi di Admin WAM 2026, Game dan WLM.`;
  if (st === "belum" && s.autoOpenAt) return `Terbuka sendiri jam ${clock(s.autoOpenAt)}, atau buka sekarang kalau peserta sudah siap.`;
  return st === "belum" ? `${people(s) ? "Buka di tengah perjalanan" : "Buka setelah peserta duduk"}. Game terbuka ${until(closing)}.` : "Jawaban sudah tersimpan. Buka lagi hanya kalau masih ada yang perlu main.";
}

/** Kendali Game di kereta (Guess the Spot dan Guess the Person): satu tombol per keadaan, jumlah yang sudah main, dan rincian yang dibuka hanya bila perlu. */
export function GtsControlScreen({ initial }: { initial: GtsControlView }) {
  const [view, setView] = useState<GtsControlView>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ session: GtsControlSession; action: "buka" | "tutup" } | null>(null);
  const toast = useToast();

  // Jumlah yang main bergerak selama game dibuka, dan orang lain bisa membuka atau menutupnya dari HP mereka.
  useEffect(() => {
    if (view.sample || !view.migrated) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<GtsControlView>(mainWamApi.gtsControl).then(({ data }) => setView(data)).catch(() => undefined);
    }, 20_000);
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
    const text = input.action === "buka" ? `${title} dibuka ${openFor(view.closing)}` : input.action === "tutup" ? `${title} ditutup` : `Ditambah ${GTS_EXTRA_MINUTES} menit`;
    toast.show({ text, tone: input.action === "tambah" ? "info" : "success" });
  }

  async function act(input: GtsControlInput, title: string) {
    setAsking(null);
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

  return <>
    <ScreenContent>
      {view.sample && <Banner tone="warning">Mode demo, data contoh. Perubahan tidak disimpan.</Banner>}
      {!view.migrated && <Banner tone="warning">Game di kereta menunggu pembaruan sistem. Hubungi tim CoE.</Banner>}
      {view.migrated && view.sessions.length === 0 && (
        <section className={css.card}>
          <EmptyState icon={Compass} size="s" headingLevel={3} title="Belum ada game">Tambahkan game dan fotonya di Admin WAM 2026, Game dan WLM.</EmptyState>
        </section>
      )}
      {view.sessions.map(s => {
        const st = shownStatus(s);
        const working = busy === s.id;
        const ready = view.sample || s.questions.some(q => q.hasPhoto);
        const played = s.groups.reduce((sum, g) => sum + g.players, 0);
        const members = s.groups.reduce((sum, g) => sum + g.members, 0);
        return (
          <section key={s.id} className={css.stack} aria-label={s.title}>
            <div className={css.card}>
              <div className={css.row}>
                <h2 className={css.heading}>{s.title}</h2>
                <Pill tone={PILL[st].tone} dot={st === "dibuka"}>{PILL[st].text}</Pill>
              </div>
              <p className={css.body}>{hint(s, st, ready, view.closing)}</p>
              {st !== "belum" && members > 0 && <ProgressBar labelSize="subtitle" label="Sudah main" valueText={`${played} dari ${members}`} value={played} max={members} />}
              {st === "dibuka" ? <div className={css.halves}>
                <Button variant="secondary" icon={<Clock />} disabled={working} onClick={() => { void act({ id: s.id, action: "tambah" }, s.title); }}>Tambah {GTS_EXTRA_MINUTES} menit</Button>
                <Button variant="danger-outline" icon={<Lock />} disabled={working} onClick={() => setAsking({ session: s, action: "tutup" })}>Tutup game</Button>
              </div> : ready && <Button block variant={st === "belum" ? "primary" : "secondary"} icon={<Play />} disabled={working} onClick={() => setAsking({ session: s, action: "buka" })}>{st === "belum" ? "Buka game" : "Buka lagi"}</Button>}
            </div>
            {st !== "belum" && s.people.length > 0 && <GtsPlayers people={s.people} open={s.open} />}
            {st !== "belum" && s.groups.length > 0 && <Fold title="Yang sudah main per kelompok">
              <Pairs rows={s.groups.map(g => ({ key: g.id, name: g.name, value: `${g.players} dari ${g.members} orang` }))} />
            </Fold>}
            {s.questions.length > 0 && <Fold title={people(s) ? "Lihat siapa saja yang ditebak" : "Lihat jawaban foto"}>
              <p className={css.body}>Jangan dibacakan ke peserta sebelum game ditutup.{people(s) ? " Orangnya" : " Fotonya"} diacak, jadi urutan tiap peserta berbeda.</p>
              <Pairs rows={[...s.questions].sort((a, b) => Number(a.hard) - Number(b.hard)).map(q => ({ key: q.id, name: q.name, value: people(s) ? (q.hasPhoto ? "Siap" : "Foto atau clue belum lengkap") : q.hasPhoto ? (q.hard ? "Sulit" : "Mudah") : "Fotonya belum ada" }))} />
            </Fold>}
          </section>
        );
      })}
    </ScreenContent>
    <ConfirmDialog open={!!asking} onCancel={() => setAsking(null)} onConfirm={() => { if (asking) void act({ id: asking.session.id, action: asking.action }, asking.session.title); }}
      title={asking?.action === "tutup" ? `Tutup ${asking.session.title}?` : `Buka ${asking?.session.title ?? ""} sekarang?`}
      body={asking?.action === "tutup" ? "Peserta tidak bisa main lagi. Jawaban yang sudah masuk tetap tersimpan." : `Semua peserta mendapat notifikasi dan bisa main ${until(view.closing)}.`}
      confirmLabel={asking?.action === "tutup" ? "Tutup game" : "Buka game"} />
  </>;
}
