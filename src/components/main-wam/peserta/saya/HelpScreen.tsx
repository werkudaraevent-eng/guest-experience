"use client";

import { useState } from "react";
import { Calculator, ChevronDown, ClipboardList, FileText, GraduationCap, Hotel, Map as MapIcon, MessageCircle, Shirt } from "lucide-react";
import type { MessageKey } from "@/lib/main-wam/i18n";
import { QR_ABSEN_VISIBLE } from "@/lib/main-wam/modules";
import { useT } from "@/components/main-wam/i18n";
import { CARBON_GUIDE_SLUG } from "@/lib/main-wam/peserta/carbon-training";
import type { Contact } from "@/lib/main-wam/peserta/contact";
import { guideIcon, guideLine } from "@/lib/main-wam/peserta/guides";
import { MOXY_NAME, type TanyaRole } from "@/lib/main-wam/tanya";
import type { MwGuide } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Avatar, Button, EyebrowLabel, List, ListRow, TextLink } from "@/components/main-wam/ui";
import { ContactSheet } from "../ContactSheet";
import { MoxyAvatar } from "../tanya/MoxyAvatar";
import { TanyaSheet } from "../tanya/TanyaAi";
import { Row, RowGroup } from "./Rows";
import css from "../peserta.module.css";

const ICONS = { map: MapIcon, hotel: Hotel, shirt: Shirt, "clipboard-list": ClipboardList, "file-text": FileText } as const;

/** A Navigator WAM is not checked in and runs the event: their two tools come first instead. */
const fieldQuestions = [
  { id: "lapangan", title: "peserta.help.q.field.title", text: "peserta.help.q.field.text" },
  { id: "unggah", title: "peserta.help.q.upload.title", text: "peserta.help.q.upload.text" },
] as const satisfies readonly { id: string; title: MessageKey; text: MessageKey }[];

/** Pertanyaan umum: short, in the words of the screens ("Absen", "Momen", "Notifikasi"). */
const questions = [
  { id: "absen", title: "peserta.help.q.absen.title", text: QR_ABSEN_VISIBLE ? "peserta.help.q.absen.textQr" : "peserta.help.q.absen.text" },
  { id: "momen", title: "peserta.help.q.momen.title", text: "peserta.help.q.momen.text" },
  { id: "notifikasi", title: "peserta.help.q.notif.title", text: "peserta.help.q.notif.text" },
  { id: "layar-utama", title: "peserta.help.q.install.title", text: "peserta.help.q.install.text" },
] as const satisfies readonly { id: string; title: MessageKey; text: MessageKey }[];

/**
 * Panduan dan bantuan (owner, 24 Dec 2026: one entry in Saya instead of Panduan, Bantuan and Bantuan in Pengaturan):
 * every guide in one list (the Jejak karbon training first while that module is on), the common questions folded
 * so the page stays short, and the panitia contact (its sheet, as elsewhere in the app). Tanya Moxy (24 Dec 2026): a row
 * that opens the same sheet as Beranda's button, while AI is ready.
 */
export function HelpScreen({ help, karbon = false, guides = [], tanya = null, who, navigator = false }: {
  help: Contact | null;
  /** Module Jejak karbon is on: its training is the first guide (KONTRAK 44). */
  karbon?: boolean;
  /** Published guides of Admin WAM (Denah venue, Hotel dan fasilitas, ...). */
  guides?: MwGuide[];
  /** Tanya AI is ready: the asker's role (its starters); null hides the row. */
  tanya?: TanyaRole | null;
  /** Nama panggilan for Moxy's greeting. */
  who?: string;
  /** The reader is a Navigator WAM. */
  navigator?: boolean;
}) {
  const t = useT();
  const [calling, setCalling] = useState(false);
  const [asking, setAsking] = useState(false);
  const hasGuides = !navigator || karbon || guides.length > 0;
  return <ScreenContent>
    {hasGuides && <ScreenSection>
      <EyebrowLabel as="h2">{t("screen.guides")}</EyebrowLabel>
      <RowGroup>
        {/* Poin kelompok, the illustrated guide (owner, 29 Dec 2026). A Navigator has no kelompok. */}
        {!navigator && <Row icon={<Calculator />} title={t("poin.tim.link")} sub={t("poin.tim.linkSub")} href={mainWamPath.teamPoints} />}
        {karbon && <Row icon={<GraduationCap />} title={t("karbonGuide.list.title")} sub={t("karbonGuide.list.sub")} href={mainWamPath.guide(CARBON_GUIDE_SLUG)} />}
        {guides.map(guide => {
          const Icon = ICONS[guideIcon[guide.kind]];
          return <Row key={guide.id} icon={<Icon />} title={guide.title} sub={guideLine(guide) || undefined} href={mainWamPath.guide(guide.slug)} />;
        })}
      </RowGroup>
    </ScreenSection>}
    {tanya && <ScreenSection>
      <RowGroup>
        <Row icon={<MoxyAvatar size={24} />} title={t("tanya.help.row", { name: MOXY_NAME })} sub={t("tanya.help.rowSub")} onClick={() => setAsking(true)} />
      </RowGroup>
    </ScreenSection>}
    <ScreenSection>
      <EyebrowLabel as="h2">{t("peserta.help.faq")}</EyebrowLabel>
      <div className={css.faqList}>
        {(navigator ? [...fieldQuestions, ...questions.filter(item => item.id !== "absen")] : questions).map(item => <details key={item.id} className={css.faqFold}>
          <summary className={css.faqSummary}><span>{t(item.title)}</span><ChevronDown aria-hidden className={css.faqChevron} /></summary>
          <p className={css.faqAnswer}>{t(item.text)}</p>
        </details>)}
      </div>
      <TextLink href={mainWamPath.settings} chevron>{t("peserta.help.openSettings")}</TextLink>
    </ScreenSection>
    {help && <ScreenSection>
      <EyebrowLabel as="h2">{t("peserta.help.stillNeed")}</EyebrowLabel>
      <List>
        <ListRow leading={<Avatar name={help.name} photo={help.photo} />} title={help.name} sub={help.role} chevron={false}
          trailing={<Button variant="secondary" size="m" icon={<MessageCircle />} onClick={() => setCalling(true)} aria-label={t("peserta.session.contactName", { name: help.name })}>{t("peserta.session.contact")}</Button>} />
      </List>
    </ScreenSection>}
    {help && <ContactSheet contact={help} title={t("peserta.session.contactCommittee")} open={calling} onClose={() => setCalling(false)} />}
    {tanya && <TanyaSheet open={asking} onClose={() => setAsking(false)} role={tanya} who={who} />}
  </ScreenContent>;
}
