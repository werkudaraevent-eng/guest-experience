import { notFound } from "next/navigation";
import { EventConsole } from "@/components/admin/shared/EventFrame";
import { eventPreviewLinks } from "../acara/links";
import { createSeedEvent } from "@/lib/seed-event";
import { Prototype } from "./Prototype";

export const dynamic = "force-dynamic";

/**
 * Prototype of an event's step list (8 Dec 2026) inside the real admin frame, built from the real parts (frame, steps of the BEO,
 * fields, chips, buttons, sheet). Hosting a visit is the worked kind. Nothing is saved. ?awal=terisi starts with sample answers.
 */
export default async function StepsPreviewPage({ searchParams }: { searchParams: Promise<{ awal?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { awal } = await searchParams;
  const event = { ...createSeedEvent(), event_kind: "kunjungan" as const, status: "draft" as const, title: "Presentasi & Training Website WG bersama Vortex Buana Edumedia", invitation_mode: "personal" as const };
  return <EventConsole event={event} current="edit" phase={undefined} person={{ name: "Contoh Dewi Lestari", role: "admin" }} previewLinks={eventPreviewLinks}>
    <Prototype key={awal} start={awal === "terisi" ? "terisi" : "kosong"} />
  </EventConsole>;
}
