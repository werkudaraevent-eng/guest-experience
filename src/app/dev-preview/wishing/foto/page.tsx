import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PhotoShow } from "@/components/wishing/PhotoShow";
import { wishFonts } from "@/components/wishing/font";

export const metadata: Metadata = { title: "Wishing Wall sebelum jam harapan", robots: { index: false } };

const photo = (seed: string, w: number, h: number) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

/** Prototype (10 Dec 2026): the wall before its wishes time, playing field photos (?kosong: none yet). */
export default async function DevPhotoShowPage({ searchParams }: { searchParams: Promise<{ kosong?: string; galeri?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const empty = params.kosong !== undefined, gallery = params.galeri !== undefined;
  const qr = await QRCode.toString("https://journey.werkudara.group/up/ctl", { type: "svg", margin: 0, color: { dark: "#2a0710", light: "#00000000" } });
  const photos = empty ? [] : [
    { id: "a", large: photo("ctlf1", 1600, 1067) }, { id: "b", large: photo("ctlf2", 1067, 1600) }, { id: "c", large: photo("ctlf3", 1600, 1067) },
  ];
  return <div className={wishFonts}>
    <PhotoShow gallery={gallery} photoUpload={gallery ? null : "/up/ctl-foto"} photos={photos} sign={{ title: "A Thousand Wishes", line: "Christmas Tree Lighting 2026" }} wishesAt="2026-12-11T18:00:00+07:00"
      heading={{ title: "A Thousand Wishes", tagline: "One Christmas, One Light" }} qr={qr} />
  </div>;
}
