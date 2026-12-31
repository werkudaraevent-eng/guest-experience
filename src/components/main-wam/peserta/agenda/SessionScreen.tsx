"use client";

import type { ReactNode } from "react";
import { Backpack, CalendarClock, CircleX, Clock, ClipboardList, FileUp, FileText, Gamepad2, Images, LockKeyhole, MailOpen, MapPin, Medal, Shirt } from "lucide-react";
import type { ChecklistItemView } from "@/lib/main-wam/ceklis/ceklis";
import { isAwardNight } from "@/lib/main-wam/award-session";
import { gameOfSession } from "@/lib/main-wam/games";
import { isOlympicsSession } from "@/lib/main-wam/olympics-session";
import type { Contact } from "@/lib/main-wam/peserta/contact";
import type { SessionView } from "@/lib/main-wam/peserta/session";
import type { Venue } from "@/lib/main-wam/tempat";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import { Banner, Button, StatusPill } from "@/components/main-wam/ui";
import { VenueCard } from "@/components/main-wam/tempat/VenueCard";
import { Checklist } from "../ceklis/Checklist";
import { DresscodeLink } from "./DresscodeLink";
import { DresscodeCard } from "../beranda/DresscodeCard";
import { InfoLainnya } from "./InfoLainnya";
import { KIND_ICONS } from "./AgendaTimeline";
import info from "./info.module.css";
import own from "./agenda.module.css";

/** An agenda's checklist as Detail sesi draws it (module Ceklis; the data is the server's, SessionData.checklist). */
export type SessionChecklistProps = { sessionId: string; items: ChecklistItemView[]; sample?: boolean };

export type SessionBodyProps = {
  view: SessionView;
  contact: Contact | null;
  /** The Denah guide; no button without one. */
  denahHref: string | null;
  /** Module Peta sekitar hotel: "Lihat di peta" (the place is at the hotel) or "Buka di Maps" (outside, with `external`); null when the place is nowhere on the map. */
  mapLink?: { href: string; external: boolean } | null;
  /** Cerita tempat: the venues this session is at. */
  venues?: Venue[];
  /** `seat`: Mejamu of Award Night (the server's AwardSeatBox), nothing for anyone without a plan. */
  slots: { absen?: ReactNode; action?: ReactNode; photos?: ReactNode; seat?: ReactNode };
  /** The agenda's checklist (module Ceklis), when it has one. */
  checklist?: SessionChecklistProps | null;
  /** The session's game is still locked (Kunci game): its button opens the guide. */
  gameLocked?: boolean;
  /** The recap of the session's game once the panitia told it (its page). */
  recapHref?: string | null;
  /** Previews: Info lainnya open. */
  openInfo?: boolean;
  /** The title as a heading of the body (the page); the sheet has it in its own header. */
  withTitle?: boolean;
  /** Kiriman spesial: the Undangan Award Night reached this person (its page), else no banner. */
  invitationHref?: string | null;
  /** The Pasar Loop (guide and worksheet) and AI Lab (files): on the session each belongs to, once the spill is open. */
  pasarHref?: string | null;
  labHref?: string | null;
};

/**
 * What Detail sesi holds (P04, revisi 16 Nov malam; after the handbook's detail card): a changed time or
 * a cancellation on top, the kind of entry and its pill (running or done; nothing before it starts),
 * title and description, a card with the time and the place ("Denah"), the checklist when the agenda
 * has one (module Ceklis), the modules' parts (agen D: Absen, the module's action; slots), soft cards
 * for dress code and "Yang perlu dibawa", and a card with "Foto sesi ini" (agen B's slot) and "Info
 * lainnya". A cancelled session keeps its facts but loses absen, actions and the checklist's ticking
 * stays (it is only a list). Shared by the sheet (the app) and the page (previews, tests).
 */
const isStasiunTugu = (text: string | null | undefined) => /\b(stasiun\s+tugu|stasiun\s+yogyakarta|pintu\s+timur)\b/i.test(text ?? "");

export function SessionBody({ view, contact, denahHref, mapLink = null, venues = [], slots, checklist, gameLocked = false, recapHref = null, openInfo, withTitle = true, invitationHref = null, pasarHref = null, labHref = null }: SessionBodyProps) {
  const t = useT();
  const cancelled = view.status === "cancelled";
  const awardNight = isAwardNight(view.title);
  const game = gameOfSession(view);
  void denahHref;
  return <>
    <Stack>
      {view.change && <Banner tone="warning" icon={<CalendarClock />} title={view.change} />}
      {cancelled && <Banner tone="error" icon={<CircleX />} title={t("peserta.session.cancelled")} />}
      {/* The sheet shows the kind in its head; as a page the body starts with it. */}
      {withTitle && <SessionKicker view={view} />}
      {withTitle ? <h2 className={own.dh}>{view.title}</h2> : <p className={own.dh} aria-hidden>{view.title}</p>}
      <div className={own.infos}>
        <div className={own.info}><Clock aria-hidden /><span><b>{view.when}</b>{view.length && <> · {view.length}</>}</span></div>
        {view.place && <div className={own.info}>
          <MapPin aria-hidden />
          <span>{view.place}</span>
          {mapLink && <Button variant="text" size="m" href={mapLink.href} external={mapLink.external} className={own.infoAction}
            aria-label={t(mapLink.external ? "peta.session.openLabel" : "peta.session.seeLabel", { place: view.place })}>{t(mapLink.external ? "peta.session.open" : "peta.session.see")}</Button>}
        </div>}
        {isStasiunTugu(view.place) && venues.length === 0 && (
          <figure className={own.landmarkCard}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static local landmark photo under /wam */}
            <img src="/wam/stasiun-tugu-pintu-timur.jpg" alt="Stasiun Tugu Yogyakarta Pintu Timur" className={own.landmarkPhoto} />
            <figcaption className={own.landmarkCap}>Titik kumpul: Pintu Timur · Jl. P. Mangkubumi</figcaption>
          </figure>
        )}
        {view.description && <div className={own.info}><FileText aria-hidden /><span className={own.lead}>{view.description}</span></div>}
      </div>
      {venues.map(venue => <VenueCard key={venue.id} venue={venue} />)}
      {invitationHref && awardNight && !cancelled && (
        <Banner tone="info" icon={<MailOpen />} title="Undanganmu" href={invitationHref}>
          Undangan Awarding Night khusus untukmu. Buka di sini.
        </Banner>
      )}
      {awardNight && !cancelled && slots.seat}
      {recapHref && !cancelled && <Button block icon={<Images />} href={recapHref}>Lihat rekap</Button>}
      {game && !cancelled && (
        <Button block variant={gameLocked || recapHref ? "secondary" : "primary"} icon={gameLocked ? <LockKeyhole /> : <Gamepad2 />} href={game.href}>{gameLocked ? "Lihat cara main" : "Buka"} {game.label}</Button>
      )}
      {pasarHref && !cancelled && <Button block icon={<ClipboardList />} href={pasarHref}>{t("pasar.open")}</Button>}
      {labHref && !cancelled && <Button block icon={<FileUp />} href={labHref}>{t("lab.open")}</Button>}
      {isOlympicsSession(view.title) && !cancelled && <Button block variant="secondary" icon={<Medal />} href={mainWamPath.olympicsResults}>{t("olympics.open")}</Button>}
      {checklist && checklist.items.length > 0 && <Checklist {...checklist} />}
      {/* Dresscode sits in Persiapan berangkat, no longer on Beranda (owner, 24 Dec 2026). */}
      {checklist && checklist.items.length > 0 && <DresscodeCard />}
      {!cancelled && slots.absen}
      {!cancelled && slots.action}
      {(view.dresscode || view.bring) && <div className={own.tips}>
        {view.dresscode && <section className={own.tip}><h3 className={own.tipHead}><Shirt aria-hidden />{t("peserta.session.dresscode")}</h3><p className={own.tipText}>{view.dresscode}</p><DresscodeLink sessionTitle={view.title} /></section>}
        {view.bring && <section className={own.tip}><h3 className={own.tipHead}><Backpack aria-hidden />{t("peserta.session.bring")}</h3><p className={own.tipText}>{view.bring}</p></section>}
      </div>}
    </Stack>
    <div className={info.list}>
      {view.infoSub && <InfoLainnya sub={view.infoSub} lineup={view.lineup} meal={view.meal} contact={contact} defaultOpen={openInfo} />}
    </div>
  </>;
}

/** The kind of entry as a small tag with its icon (prototipe .kt), and its pill when running or done: the sheet's kicker, or the page's first line. */
export function SessionKicker({ view }: { view: SessionView }) {
  const t = useT();
  const KindIcon = KIND_ICONS[view.kind];
  return <span className={own.kicker}>
    <span className={own.kind}><KindIcon aria-hidden />{t(`peserta.session.kind.${view.kind}`)}</span>
    {(view.status === "live" || view.status === "done") && <StatusPill status={view.status} />}
  </span>;
}

/** Detail sesi as a page (previews and tests; the app opens it as a sheet over Agenda, SessionSheet). */
export function SessionScreen(props: Omit<SessionBodyProps, "withTitle">) {
  return <ScreenContent><SessionBody {...props} /></ScreenContent>;
}
