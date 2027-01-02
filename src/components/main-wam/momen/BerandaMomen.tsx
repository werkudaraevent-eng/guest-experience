import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Camera, Images, Plus } from "lucide-react";
import { Words } from "@/components/main-wam/i18n";
import { Button, Card, PhotoFill, Pill, Skeleton } from "@/components/main-wam/ui";
import { newPhotosText, uploadedByText } from "@/lib/main-wam/momen/stack";
import { mainWamPath } from "@/lib/routes";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { readLang } from "@/lib/server/main-wam/lang";
import { t } from "@/lib/main-wam/i18n";
import { newForMe } from "@/lib/server/main-wam/momen/feed";
import { sessionById } from "@/lib/server/main-wam/read";
import { HomeHead } from "../peserta/beranda/HomeHead";
import { MozaikPartSkeleton } from "./BerandaMozaik";
import { MomenQueueRunner } from "./upload/QueueRunner";
import css from "./beranda-momen.module.css";

/**
 * P01: the Momen card on Beranda, under Jejak karbon: X SLOT (fondasi), owner agen B; agen A renders it as it is. The mosaic is
 * made of the same photos, so it is the lower part of this card (`mosaic`), with a link of its own (owner, 26 Dec 2026). The card also
 * starts sending photos still queued on this phone (U03): the app was opened. It streams like Jejak karbon's card: Beranda shows at
 * once with the card's frame, and its photos follow, so the cards above never wait for them.
 */
export function BerandaMomen(props: MomenProps) {
  return <Suspense fallback={<MomenCard photos={[]} sub={<Skeleton width="60%" />} runner={false} mosaic={props.mosaic ? <MozaikPartSkeleton /> : null} />}><Momen {...props} /></Suspense>;
}

type MomenProps = { context: MainWamContext; now: Date; /** BerandaMozaik while its module is on. */ mosaic?: ReactNode };
async function Momen({ context, now, mosaic }: MomenProps) {
  const lang = await readLang();
  const news = await newForMe(context).catch(() => ({ unseen: 0, total: 0, latest: [], migrated: false }));
  // "Sari mengunggah di Aula Utama · 2 mnt lalu": the newest photo of someone else, with the name Momen itself shows on it. Never the person's own.
  const latest = news.latest.find(photo => !photo.mine);
  const place = latest?.sessionId ? (await sessionById(latest.sessionId).catch(() => null))?.title ?? null : null;
  const by = latest ? uploadedByText(latest.owner.name, place, latest.visibleAt, now, lang) : null;
  return <MomenCard photos={news.latest.map(photo => photo.src.kecil)} unseen={news.unseen} by={by} sub={news.migrated ? newPhotosText(news.unseen, news.total, lang) : t(lang, "momen.noneYet")} mosaic={mosaic} />;
}

/** The card itself (also for previews): the photos are never darkened or written on (owner, 25 Dec 2026). */
export function MomenCard({ photos, sub, by = null, unseen = 0, runner = true, mosaic }: { photos: (string | null)[]; sub: ReactNode; /** "Sari mengunggah di Aula Utama · 2 mnt lalu": replaces `sub` when there is a photo of someone else. */ by?: string | null; /** How many are new: the "12 baru" at the top right. */ unseen?: number; runner?: boolean; /** The mosaic part (MozaikPart), under the button. */ mosaic?: ReactNode }) {
  const three = [0, 1, 2].map(index => photos[index] ?? null);
  return <Card as="article" className={css.tile}>
    {runner && <MomenQueueRunner />}
    <Link href={mainWamPath.moments()} className={css.open}>
    <HomeHead icon={<Images aria-hidden />} title={<Words k="ui.moments" />} note={unseen > 0 && <Pill><Words k="momen.card.new" vars={{ n: unseen }} /></Pill>} />
    <span className={css.collage} aria-hidden>
      {/* A slot with no photo yet is a quiet camera tile, never a blank block (owner, 24 Dec 2026). */}
      {three.map((src, index) => src
        ? <PhotoFill key={index} photo={{ src }} tone={(index + 1) as 1 | 2 | 3} className={css.photo} />
        : <span key={index} className={`${css.photo} ${css.slot}`}><Camera size={24} strokeWidth={1.75} /></span>)}
    </span>
    <span className={css.line}>{by ?? sub}</span>
    </Link>
    <Button variant="tonal" size="m" block icon={Plus} href={mainWamPath.camera()}><Words k="momen.takePhoto" /></Button>
    {mosaic}
  </Card>;
}
