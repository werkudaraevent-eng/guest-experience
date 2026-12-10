import { networkInterfaces } from "node:os";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { DemoWall } from "@/components/wishing/Live";
import { wishFonts } from "@/components/wishing/font";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wishing Wall · Werkudara Group", robots: { index: false } };

/** This computer's address on the office network, so a phone scanning the wall's QR reaches the prototype. */
function lanAddress(): string | null {
  for (const list of Object.values(networkInterfaces())) {
    const found = list?.find(item => item.family === "IPv4" && !item.internal && /^(10|172|192)\./.test(item.address));
    if (found) return found.address;
  }
  return null;
}

/** Prototype (10 Dec 2026): the Wishing Wall for the main screen, live from the phone page in the same browser. */
export default async function DevWishingWallPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const host = (await headers()).get("host") ?? "localhost:3000";
  const [name, port] = host.split(":");
  const reach = name === "localhost" || name === "127.0.0.1" ? `${lanAddress() ?? name}${port ? `:${port}` : ""}` : host;
  const url = `http://${reach}/dev-preview/wishing`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#2a0710", light: "#00000000" } });
  return <div className={wishFonts}><DemoWall qr={qr} address={url.replace(/^https?:\/\//, "")} /></div>;
}
