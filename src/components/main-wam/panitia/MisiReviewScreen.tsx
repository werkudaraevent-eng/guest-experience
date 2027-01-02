"use client";

import { useEffect, useState } from "react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Segmented, useToast } from "@/components/main-wam/ui";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { MISI_REJECT_REASONS, type MisiReviewItem } from "@/lib/main-wam/misi/panitia-review";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { mainWamApi } from "@/lib/routes";
import css from "../game/game.module.css";
import { ReasonSheet, ReviewCard } from "./ReviewCard";
import cards from "./review.module.css";

type Scope = MisiReviewItem["scope"];
type Queue = { items: MisiReviewItem[] };

/** Foto misi: foto misi yang menunggu keputusan panitia, antrean yang sama dengan Admin WAM (Misi, Tinjauan). */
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
          label="Foto misi"
          value={scope}
          onChange={setScope}
          options={[{ value: "kelompok", label: `Kelompok (${count("kelompok")})` }, { value: "mandiri", label: `Mandiri (${count("mandiri")})` }]}
        />
        {!shown.length && <p className={css.body}>Belum ada foto misi yang perlu diputuskan.</p>}
        {shown.map(item => (
          <ReviewCard key={item.id} photo={item.hasPhoto ? mainWamApi.missionProofPhoto(item.id) : undefined} alt={`Foto ${item.person} untuk ${item.title}`} title={item.title} team={item.group || "Tanpa kelompok"}
            busy={!!busy} approving={busy === `${item.id}:disetujui:`} onApprove={() => void decide(item, "disetujui")} onReject={() => setRejecting(item)}>
            <p className={cards.line}>Dikirim {item.person}, jam {hhmm(item.submittedAt)}</p>
            {item.tagged.length > 0 && <p className={cards.line}>Bersama {item.tagged.join(", ")}</p>}
            {item.rules.length > 0 && <p className={cards.line}>Syaratnya: {item.rules.join(" · ")}</p>}
            {item.note && <p className={cards.line}>Catatan pemeriksa otomatis: {item.note}</p>}
          </ReviewCard>
        ))}

        <ReasonSheet open={!!rejecting} subject={rejecting ? `${rejecting.person}, ${rejecting.title}` : undefined} reasons={MISI_REJECT_REASONS} busy={!!busy}
          sending={rejecting && busy?.startsWith(`${rejecting.id}:ditolak:`) ? busy.slice(`${rejecting.id}:ditolak:`.length) : null}
          onClose={() => setRejecting(null)} onPick={reason => { if (rejecting) void decide(rejecting, "ditolak", reason); }} />
      </div>
    </ScreenContent>
  );
}
