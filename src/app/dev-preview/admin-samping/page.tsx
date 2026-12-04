import { notFound } from "next/navigation";
import { AdminSamping } from "./AdminSamping";

export const dynamic = "force-dynamic";

/**
 * Prototype (2 Dec 2026): the admin with a side menu, sample data only. ?opsi=a keeps one menu and
 * shows an event's pages as tabs; ?opsi=b swaps the menu for the event's (or app's) own pages.
 */
export default async function DevAdminSamping({ searchParams }: { searchParams: Promise<{ opsi?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const opsi = (await searchParams).opsi;
  return <AdminSamping initial={opsi === "a" ? "a" : "b"} />;
}
