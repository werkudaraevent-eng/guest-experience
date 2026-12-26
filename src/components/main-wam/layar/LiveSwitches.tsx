"use client";

import { useState } from "react";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { List, SectionHeader, SwitchRow, useToast } from "@/components/main-wam/ui";
import { LAYAR_GAMES, LAYAR_TITLES, type LayarGame } from "@/lib/main-wam/layar";
import { mainWamApi } from "@/lib/routes";

/** Panitia, Game dan misi: which games show the Lihat live icon to participants (all off until switched on; permintaan pemilik 26 Des 2026). */
export function LiveSwitches({ initial }: { initial: LayarGame[] }) {
  const [games, setGames] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function change(game: LayarGame, on: boolean) {
    setBusy(true);
    try {
      const { data, message } = await mwRequest<{ games: LayarGame[] }>(mainWamApi.liveControl, { method: "PUT", json: { game, on } });
      setGames(data.games);
      toast.show({ text: message, tone: "success" });
    } catch (error) {
      toast.show({ text: failText(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <SectionHeader title="Lihat live di HP peserta" />
      <List>
        {LAYAR_GAMES.map(game => (
          <SwitchRow key={game} inList title={LAYAR_TITLES[game]} sub={games.includes(game) ? "Ikon TV tampil di layar game" : "Ikon TV disembunyikan"} checked={games.includes(game)} disabled={busy} onChange={on => { void change(game, on); }} />
        ))}
      </List>
    </section>
  );
}
