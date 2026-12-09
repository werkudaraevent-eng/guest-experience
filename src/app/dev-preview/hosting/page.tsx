import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { asTheme, THEME_COOKIE } from "@/lib/hr/theme";
import { HostingApp } from "@/components/hosting/HostingApp";
import { jakarta } from "@/components/hr/font";
import { marcellus } from "@/components/tv/font";
import hr from "@/components/hr/hr.module.css";
import { LangProvider } from "@/components/hr/lang";

export const dynamic = "force-dynamic";

/**
 * Prototype of Hosting (8 Dec 2026), the phone app for office visits: the committee fills in only
 * the event and the guests. Made-up visits and people, kept in memory (nothing is saved); the
 * WhatsApp button opens a real wa.me link with the message ready. Look and parts are WG People's.
 */
export default async function DevHostingPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const theme = asTheme((await cookies()).get(THEME_COOKIE)?.value);
  return <div id="wg-tema" className={`${jakarta.variable} ${marcellus.variable} ${hr.theme}`} data-tema={theme} lang="id"><LangProvider initial="id"><HostingApp theme={theme} /></LangProvider></div>;
}
