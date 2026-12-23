"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, CloudSun, FileText, History, Images, KeyRound, Leaf, LifeBuoy, Lock, LogOut, Map as MapIcon, Settings, ShieldCheck, Trophy, TrainFront, Users } from "lucide-react";
import { mainWamPath, praWamApi } from "@/lib/routes";
import { ScreenContent, ScreenSection, ShellActions } from "@/components/main-wam/shell";
import { Avatar, ConfirmDialog, EyebrowLabel, IconButton, SrOnly } from "@/components/main-wam/ui";
import { DemoSwitch } from "@/components/main-wam/demo/DemoSwitch";
import type { DemoRole } from "@/lib/main-wam/types";
import { useLang, useT } from "@/components/main-wam/i18n";
import { number } from "@/lib/main-wam/i18n";
import { failText, mwRequest } from "../request";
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
  /** "Kamar 208" · "3 orang · bersama Sari, Dewi"; null before HR publishes the rooms. */
  room: { title: string; sub: string } | null;
  /** The tokoh of the person's questionnaire card ("Marie Curie", persona "Pemikir"): its name shows under the name on the profile card; null/absent while there is no card: no line then. */
  figure?: { name: string; persona: string; colors: [string, string] } | null;
  /** Module Misi is on for this person and the points are read: the "Misi dan poin" row with its total. Null/absent: no row. */
  points?: number | null;
  /** Module Mozaik is on: its row ("Mozaik 2026") under Info acara, opening the Mozaik page. */
  mosaic?: boolean;
  /** Module Jejak karbon is on: its row under Info acara. */
  carbon?: boolean;
  /** Module Peta sekitar hotel is on: its row under Info acara. */
  map?: boolean;
  /** Group name to show on Kelompokku tile (fallback: OPUS when demo). */
  groupName?: string | null;
  groupSize?: number | null;
  /** Role helpers for Alat panitia / Data BOD rows. */
  isCommittee?: boolean;
  isBod?: boolean;
  /** Controlled by panitia switch (`mw_mission_settings.leaderboard_open`). */
  rankingOpen?: boolean;
  /** Mode demo, for a penguji: the role drawn now; shows "Lihat sebagai" (Peserta, Panitia, BOD). Null/absent = no switch. */
  demo?: DemoRole | null;
  /** Previews: a sheet or the dialog open. */
  open?: "foto" | "keluar" | null;
  /**
   * Navigator WAM (23 Des 2026): no kelompok, game, points or awards, so no Kelompokku tile, Klasemen, Mozaik, Misi or
   * Riwayat poin row (the room stays in its row). The page puts "Navigator WAM" in `line` where the job title goes.
   */
  navigator?: boolean;
};

/**
 * Saya (P05, P05B for BOD; panitia use P05 too): the profile card (tap: Foto profil sheet) with the
 * room, Info acara (Perjalanan, Panduan, Mozaik 2026 and Jejak karbon while their modules are on), then Bantuan (a page) and
 * Keluar (a dialog). Pengaturan is the gear at the top right of the bar, only there (final prototype). Akses MCP (BOD with
 * access) is at the foot of Pengaturan.
 */
export function SayaScreen({ name, fullName, line, photo, room, carbon = false, map = false, mosaic = false, figure = null, points = null, demo = null, open = null, groupName = null, groupSize = null, isCommittee = false, isBod = false, rankingOpen = false, navigator = false }: SayaProps) {
  const t = useT();
  const { lang } = useLang();
  const [sheet, setSheet] = useState<"foto" | "keluar" | null>(open);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setLeaving(true); setError(null);
    try {
      await mwRequest(praWamApi.logout, { method: "POST" });
      // A full load: nothing of this person stays in the app's memory.
      window.location.assign(mainWamPath.login());
    } catch (problem) { setError(failText(problem)); setLeaving(false); }
  }

  return <ScreenContent>
    <ShellActions>
      <IconButton variant="tonal" icon={Settings} label={t("screen.settings")} href={mainWamPath.settings} />
    </ShellActions>
    <div className={css2.stack}>
      <button type="button" className={css2.profile} onClick={() => setSheet("foto")} aria-haspopup="dialog">
        <Avatar name={name} photo={photo} size={64} />
        <span className={css2.profileText}>
          <span className={css2.profileName}>{name}</span>
          {figure && <span className={css2.profileFigure}>
            <span className={css2.figureDot} style={{ backgroundImage: `linear-gradient(160deg, ${figure.colors[0]}, ${figure.colors[1]})` }} aria-hidden />
            <SrOnly>{t("peserta.me.figure")}: </SrOnly>{figure.name}
          </span>}
          {line && <span className={css2.profileLine}>{line}</span>}
        </span>
        <Camera aria-hidden className={css2.profileCam} />
        {fullName !== name && <SrOnly>{`, ${fullName}`}</SrOnly>}
        <SrOnly>{`, ${t("peserta.me.changePhoto")}`}</SrOnly>
      </button>
      {!navigator && <div className={css2.pairTiles}>
        {isBod ? (
          <>
            <Link href="/wam2026/bod" className={css2.miniTile}>
              <span className={css2.miniLabel}>DATA BOD</span>
              <span className={css2.miniValue}>Skor game</span>
              <span className={css2.miniSub}>Klasemen sementara</span>
            </Link>
            <Link href="/wam2026/bod/data" className={css2.miniTile}>
              <span className={css2.miniLabel}>JEJAK KARBON</span>
              <span className={css2.miniValue}>7.740 kg</span>
              <span className={css2.miniSub}>Lihat ringkasan</span>
            </Link>
          </>
        ) : (
          <>
            <Link href="/wam2026/saya/kelompok" className={css2.miniTile}>
              <span className={css2.miniLabel}>KELOMPOKKU</span>
              <span className={css2.miniValue}>{groupName ?? "OPUS"}</span>
              <span className={css2.miniSub}>{groupSize ? `${groupSize} orang` : "10 orang"}</span>
            </Link>
            <a href={mainWamPath.room} className={css2.miniTile}>
              <span className={css2.miniLabel}>TEMAN SEKAMAR</span>
              <span className={css2.miniValue}>{room ? room.title : "Kamar"}</span>
              <span className={css2.miniSub}>{room ? room.sub : t("peserta.me.roomWaiting")}</span>
            </a>
          </>
        )}
      </div>}
      <RowGroup>
        {room
          ? <Row icon={<KeyRound />} title={room.title} sub={room.sub} href={mainWamPath.room} />
          : <Row icon={<KeyRound />} title={t("screen.room")} sub={t("peserta.me.roomWaiting")} href={mainWamPath.room} />}
        <Row icon={<TrainFront />} title={t("screen.travel")} href={mainWamPath.travel()} />
      </RowGroup>
      <EyebrowLabel as="h2">{t("peserta.me.eventInfo")}</EyebrowLabel>
      <RowGroup label={t("peserta.me.eventInfo")}>
        <Row icon={<FileText />} title={t("screen.guides")} href={mainWamPath.guides} />
        {map && <Row icon={<MapIcon />} title={t("peta.me.row")} value="3 km" href={mainWamPath.map({ from: "saya" })} />}
        <Row icon={<CloudSun />} title="Kondisi Batu" value="21°C" href="/wam2026/kondisi-batu" />
        {!navigator && <Row icon={<Lock />} title="Klasemen WAM" value={rankingOpen ? "Terbuka" : isBod || isCommittee ? "Sementara" : "Terkunci"} href="/wam2026/klasemen" />}
        {mosaic && !navigator && <Row icon={<Images />} title={t("peserta.me.mosaic")} href={mainWamPath.mosaic()} />}
        {points !== null && !navigator && <Row icon={<Trophy />} title={t("peserta.me.missions")} value={t("peserta.me.points", { n: number(lang, points) })} href={mainWamPath.missions} />}
        {/* Riwayat poin: every row that earned points (Momen, gratitude, Jejak karbon, Misi). The total shows on the Misi row above while Misi is on; not repeated here. */}
        {!navigator && <Row icon={<History />} title={t("poin.me.row")} href={mainWamPath.pointHistory} />}
        {carbon && <Row icon={<Leaf />} title={t("peserta.me.carbon")} href={mainWamPath.carbon("saya")} />}
      </RowGroup>
      {(isCommittee || isBod) && (
        <RowGroup>
          {isCommittee && <Row icon={<ShieldCheck />} title="Alat panitia" href={mainWamPath.committee} />}
          {isCommittee && <Row icon={<Users />} title="Kelompok" href={mainWamPath.groupsManage} />}
          {isBod && <Row icon={<ShieldCheck />} title="Data BOD" href="/wam2026/bod" />}
        </RowGroup>
      )}
      <RowGroup>
        <Row icon={<LifeBuoy />} title={t("peserta.me.help")} href={mainWamPath.help} />
        <Row icon={<LogOut />} title={t("peserta.me.signOut")} danger chevron={false} onClick={() => setSheet("keluar")} aria-haspopup="dialog" />
      </RowGroup>
    </div>

    {demo && <ScreenSection><DemoSwitch role={demo} /></ScreenSection>}

    <ProfileSheet open={sheet === "foto"} onClose={() => setSheet(null)} name={name} fullName={fullName} line={line} photo={photo} />
    <ConfirmDialog open={sheet === "keluar"} onCancel={() => { setSheet(null); setError(null); }} onConfirm={signOut} tone="danger" icon={<LogOut />}
      title={t("peserta.me.signOutTitle")} body={error ?? undefined} confirmLabel={t("peserta.me.signOut")} busy={leaving} busyLabel={t("peserta.me.signingOut")} />
  </ScreenContent>;
}
