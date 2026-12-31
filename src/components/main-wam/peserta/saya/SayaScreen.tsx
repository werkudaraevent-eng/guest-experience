"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, CloudSun, Hotel, IdCard, Images, KeyRound, Leaf, LifeBuoy, Map as MapIcon, Medal, Settings, ShieldCheck, Shirt, Trophy, TrainFront, Users } from "lucide-react";
import { mainWamPath } from "@/lib/routes";
import { ScreenContent, ScreenSection, ShellChrome } from "@/components/main-wam/shell";
import { Avatar, EyebrowLabel, IconButton, SrOnly } from "@/components/main-wam/ui";
import { DemoSwitch } from "@/components/main-wam/demo/DemoSwitch";
import type { DemoRole } from "@/lib/main-wam/types";
import { useLang, useT } from "@/components/main-wam/i18n";
import { number } from "@/lib/main-wam/i18n";
import { DRESSCODE_ACTIVITIES } from "@/lib/main-wam/dresscode";
import type { CardSummary } from "@/lib/pra-wam/card-face";
import { FigureCardSheet, FigureCardTile } from "./FigureCard";
import { ProfileSheet } from "./ProfileSheet";
import { Row, RowGroup } from "./Rows";
import css2 from "./saya.module.css";

export type SayaProps = {
  /** Nama panggilan: the avatar's initial (as everywhere else in the app). */
  name: string;
  /** Full name on the card (Profil is the person's own). */
  fullName: string;
  /** "jabatan - nama departemen" ("Creative Designer - Kreatif"); the department alone when there is no job title. */
  line: string;
  photo: string | null;
  /** "Kamar 208" · "3 orang · bersama Sari, Dewi" (roomRow; no number until check-in); null before HR publishes the rooms. */
  room: { title: string; sub: string } | null;
  /** The tokoh of the person's questionnaire card ("Marie Curie", persona "Pemikir"): its name shows under the name on the profile card; null/absent while there is no card: no line then. */
  figure?: { name: string; persona: string; colors: [string, string] } | null;
  /** The person's own questionnaire card: its picture small under the profile card, whole in a sheet on tap; null/absent = none yet. */
  card?: CardSummary | null;
  /** Module Misi is on for this person and the points are read: the "Misi dan poin" row with its total. Null/absent: no row. */
  points?: number | null;
  /** Module Mozaik is on: its row ("Mozaik 2026") under Info acara, opening the Mozaik page. */
  mosaic?: boolean;
  /** Module Jejak karbon is on: its row under Info acara. */
  carbon?: boolean;
  /** Module Peta sekitar hotel is on: its row under Info acara. */
  map?: boolean;
  /** The hotel's name while its page is published: its row under the room (owner, 31 Dec 2026). Null/absent: no row. */
  hotel?: string | null;
  /** Group name to show on Kelompokku tile (fallback: OPUS when demo). */
  groupName?: string | null;
  groupSize?: number | null;
  /** Role helpers: the Data BOD rows, and Klasemen WAM before the ranking is open. */
  isBod?: boolean;
  isCommittee?: boolean;
  /** Controlled by panitia switch (`mw_mission_settings.leaderboard_open`). */
  rankingOpen?: boolean;
  /** Mode demo, for a penguji: the role drawn now; shows "Lihat sebagai" (Peserta, Panitia, BOD). Null/absent = no switch. */
  demo?: DemoRole | null;
  /** Previews: a sheet or the dialog open. */
  open?: "foto" | "kartu" | "keluar" | null;
  /**
   * Navigator WAM (23 Des 2026): no kelompok, game, points or awards, so no Kelompokku tile, Klasemen, Mozaik, Misi or
   * Riwayat poin row (the room stays in its row). The page puts "Navigator WAM" in `line` where the job title goes.
   */
  navigator?: boolean;
  /** BOD: the event's carbon total so far (kg), read from Jejak karbon; null while nothing is counted yet. */
  bodCarbonKg?: number | null;
};

/**
 * Saya (P05, P05B for BOD; panitia use P05 too): the profile card (tap: Foto profil sheet) with the
 * room, Info acara (Perjalanan, Panduan, Mozaik 2026 and Jejak karbon while their modules are on), then Bantuan (a page) and
 * Keluar (a dialog). Pengaturan is the gear at the top right of the bar, only there (final prototype). Akses MCP (BOD with
 * access) is at the foot of Pengaturan.
 */
export function SayaScreen({ name, fullName, line, photo, room, carbon = false, map = false, mosaic = false, hotel = null, figure = null, card = null, points = null, demo = null, open = null, groupName = null, groupSize = null, isCommittee = false, isBod = false, rankingOpen = false, navigator = false, bodCarbonKg = null }: SayaProps) {
  const t = useT();
  const { lang } = useLang();
  const [sheet, setSheet] = useState<"foto" | "kartu" | null>(open === "foto" || open === "kartu" ? open : null);

  return <ScreenContent>
    {/* No top bar on Saya (owner, 24 Dec 2026): the profile card leads, Pengaturan is its gear at the right, the camera sits on the avatar. */}
    <ShellChrome hideTopBar />
    <div className={`${css2.stack} ${css2.noBar}`}>
      <div className={css2.profileCard}>
      <button type="button" className={css2.profile} onClick={() => setSheet("foto")} aria-haspopup="dialog">
        <span className={css2.avatarWrap}>
          <Avatar name={name} photo={photo} size={64} />
          <span className={css2.avatarCam} aria-hidden><Camera /></span>
        </span>
        <span className={css2.profileText}>
          <span className={css2.profileName}>{name}</span>
          {figure && <span className={css2.profileFigure}>
            <span className={css2.figureDot} style={{ backgroundImage: `linear-gradient(160deg, ${figure.colors[0]}, ${figure.colors[1]})` }} aria-hidden />
            <SrOnly>{t("peserta.me.figure")}: </SrOnly>{figure.name}
          </span>}
          {/* "CoE - OPUS": the department, then the person's group (owner, 23 Des). */}
          {(line || groupName) && <span className={css2.profileLine}>{[line, navigator ? null : groupName].filter(Boolean).join(" - ")}</span>}
        </span>
        {fullName !== name && <SrOnly>{`, ${fullName}`}</SrOnly>}
        <SrOnly>{`, ${t("peserta.me.changePhoto")}`}</SrOnly>
      </button>
      <IconButton variant="tonal" icon={Settings} label={t("screen.settings")} href={mainWamPath.settings} className={css2.profileGear} />
      </div>
      {card && <FigureCardTile card={card} onOpen={() => setSheet("kartu")} />}
      {!navigator && isBod && <div className={css2.pairTiles}>
        <Link href="/wam2026/bod" className={css2.miniTile}>
          <span className={css2.miniLabel}>DATA BOD</span>
          <span className={css2.miniValue}>Skor game</span>
          <span className={css2.miniSub}>Klasemen sementara</span>
        </Link>
        <Link href="/wam2026/bod/data" className={css2.miniTile}>
          <span className={css2.miniLabel}>JEJAK KARBON</span>
          <span className={css2.miniValue}>{bodCarbonKg !== null ? `${number(lang, Math.round(bodCarbonKg))} kg` : "Belum ada"}</span>
          <span className={css2.miniSub}>Lihat ringkasan</span>
        </Link>
      </div>}
      <RowGroup>
        {room
          ? <Row icon={<KeyRound />} title={room.title} sub={room.sub} href={mainWamPath.room} />
          : <Row icon={<KeyRound />} title={t("screen.room")} sub={t("peserta.me.roomWaiting")} href={mainWamPath.room} />}
        {hotel && <Row icon={<Hotel />} title={hotel} sub={t("hotel.rowSub")} href={mainWamPath.hotel} />}
        {/* Kelompokku: the team card (roles, tagline) is reached from here now that the two tiles are gone (owner, 23 Des). */}
        {!navigator && !isBod && <Row icon={<Users />} title={t("peserta.me.myGroup")} value={groupName ?? undefined} sub={groupSize ? t("peserta.me.groupSize", { n: groupSize }) : undefined} href="/wam2026/saya/kelompok" />}
        <Row icon={<IdCard />} title={t("peserta.tokoh.title")} sub={t("peserta.tokoh.rowSub")} href={mainWamPath.characters} />
        <Row icon={<TrainFront />} title={t("screen.travel")} href={mainWamPath.travel()} />
        <Row icon={<Shirt />} title={t("dresscode.screen")} value={t("dresscode.me.sub", { n: DRESSCODE_ACTIVITIES.length })} href={mainWamPath.dresscode()} />
      </RowGroup>
      <EyebrowLabel as="h2">{t("peserta.me.eventInfo")}</EyebrowLabel>
      <RowGroup label={t("peserta.me.eventInfo")}>
        {/* Peta and Kondisi Batu are one row (owner, 24 Dec 2026): the map opens with the weather card on top. Without the map, the weather page. */}
        {map
          ? <Row icon={<MapIcon />} title={t("peta.me.row")} sub={t("peta.me.rowSub")} href={mainWamPath.map({ from: "saya" })} />
          : <Row icon={<CloudSun />} title="Kondisi Batu" href="/wam2026/kondisi-batu" />}
        {/* A peserta gets the row only once the ranking is open; BOD and Panitia always (owner, 26 Dec 2026). */}
        {!navigator && (rankingOpen || isBod || isCommittee) && <Row icon={<Medal />} title="Klasemen WAM" href="/wam2026/klasemen" />}
        {mosaic && !navigator && <Row icon={<Images />} title={t("peserta.me.mosaic")} href={mainWamPath.mosaic()} />}
        {points !== null && !navigator && <Row icon={<Trophy />} title={t("peserta.me.missions")} value={t("peserta.me.points", { n: number(lang, points) })} href={mainWamPath.missions} />}
        {/* Rincian poin is opened by the points on Misi (owner, 24 and 25 Dec 2026), not from a row here. */}
        {carbon && <Row icon={<Leaf />} title={t("peserta.me.carbon")} href={mainWamPath.carbon("saya")} />}
      </RowGroup>
      {/* Alat panitia and Kelompok live in the Panitia tab (owner, 24 Dec 2026), not here. */}
      {isBod && (
        <RowGroup>
          <Row icon={<ShieldCheck />} title="Data BOD" href="/wam2026/bod" />
        </RowGroup>
      )}
      <RowGroup>
        <Row icon={<LifeBuoy />} title={t("peserta.me.help")} href={mainWamPath.help} />
      </RowGroup>
    </div>

    {demo && <ScreenSection><DemoSwitch role={demo} /></ScreenSection>}

    {card && <FigureCardSheet card={card} open={sheet === "kartu"} onClose={() => setSheet(null)} />}
    <ProfileSheet open={sheet === "foto"} onClose={() => setSheet(null)} name={name} fullName={fullName} line={line} photo={photo} />
  </ScreenContent>;
}
