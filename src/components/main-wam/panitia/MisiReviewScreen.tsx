"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, Pill, Segmented, Sheet, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { MISI_REJECT_REASONS, type MisiReviewItem } from "@/lib/main-wam/misi/panitia-review";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { mainWamApi } from "@/lib/routes";
import css from "../game/game.module.css";
import photoCss from "../game/wahana/wahana.module.css";

type Scope = MisiReviewItem["scope"];
type Queue = { items: MisiReviewItem[] };

/** Persetujuan Misi: foto misi yang menunggu keputusan panitia, antrean yang sama dengan Admin WAM (Misi, Tinjauan). */
export function MisiReviewScreen({ initial }: { initial: MisiReviewItem[] }) {
  const [items, setItems] = useState(initial);
  const [scope, setScope] = useState<Scope>(() => (initial.length && !initial.some(item => item.scope === "kelompok") ? "mandiri" : "kelompok"));
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<MisiReviewItem | null>(null);
  const toast = useToast();

  // A live queue: read again every 20 seconds while the screen is in front and nothing is being decided.
  useEffect(() => {
    if (busy) return;
    let stale = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      mwRequest<Queue>(mainWamApi.missionQueue).then(({ data }) => { if (!stale) setItems(data.items); }).catch(() => undefined);
    }, 20_000);
    return () => { stale = true; window.clearInterval(timer); };
  }, [busy]);

  async function decide(item: MisiReviewItem, status: "disetujui" | "ditolak", note = "") {
    setBusy(`${item.id}:${status}:${note}`);
    try {
      const { data, message } = await mwRequest<Queue>(mainWamApi.missionDecision(item.id), { method: "POST", json: { status, note } });
      setItems(data.items);
      setRejecting(null);
      toast.show({ text: message, tone: status === "disetujui" ? "success" : "info" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
      await mwRequest<Queue>(mainWamApi.missionQueue).then(({ data }) => { setItems(data.items); setRejecting(null); }).catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  const count = (value: Scope) => items.filter(item => item.scope === value).length;
  const shown = items.filter(item => item.scope === scope);
  return (
    <ScreenContent>
      <div className={css.stack}>
        <Segmented<Scope>
          label="Tab Persetujuan Misi"
          value={scope}
          onChange={setScope}
          options={[{ value: "kelompok", label: `Kelompok (${count("kelompok")})` }, { value: "mandiri", label: `Mandiri (${count("mandiri")})` }]}
        />
        {!shown.length && <p className={css.body}>Belum ada foto misi yang perlu diputuskan.</p>}
        {shown.map(item => (
          <section key={item.id} className={css.card}>
            {item.hasPhoto && (
              // A private photo behind a short-lived storage address: a plain <img>.
              // eslint-disable-next-line @next/next/no-img-element
              <a href={mainWamApi.missionProofPhoto(item.id)} target="_blank" rel="noreferrer"><img className={photoCss.photo} src={mainWamApi.missionProofPhoto(item.id)} alt={`Foto ${item.person} untuk ${item.title}`} loading="lazy" decoding="async" /></a>
            )}
            <div className={css.row}>
              <div>
                <p className={css.kicker}>{item.group || "Tanpa kelompok"}</p>
                <h2 className={css.heading}>{item.title}</h2>
              </div>
              <Pill tone="warning">+{item.points}</Pill>
            </div>
            <p className={css.body}>{item.person} · dikirim {hhmm(item.submittedAt)}</p>
            {item.tagged.length > 0 && <p className={css.body}>Ditandai: {item.tagged.join(", ")}</p>}
            {item.rules.length > 0 && <p className={css.body}>Syarat: {item.rules.join(" · ")}</p>}
            <div className={css.rowWrap}>
              <Button size="m" icon={<Check />} loading={busy === `${item.id}:disetujui:`} disabled={!!busy} onClick={() => void decide(item, "disetujui")}>Setuju</Button>
              <Button size="m" variant="danger-outline" icon={<X />} disabled={!!busy} onClick={() => setRejecting(item)}>Tolak</Button>
            </div>
          </section>
        ))}

        <Sheet
          open={!!rejecting}
          onClose={() => setRejecting(null)}
          locked={!!busy}
          title="Alasan menolak"
          subtitle={rejecting ? `${rejecting.person} · ${rejecting.title}` : undefined}
        >
          {rejecting && (
            <div className={css.stack}>
              {MISI_REJECT_REASONS.map(reason => (
                <Button key={reason} block variant="secondary" loading={busy === `${rejecting.id}:ditolak:${reason}`} disabled={!!busy} onClick={() => void decide(rejecting, "ditolak", reason)}>
                  {reason}
                </Button>
              ))}
            </div>
          )}
        </Sheet>
      </div>
    </ScreenContent>
  );
}
