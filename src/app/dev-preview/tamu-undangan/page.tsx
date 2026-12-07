import { notFound } from "next/navigation";
import { Demo } from "./Demo";

export const dynamic = "force-dynamic";

/** Layout check for the inline guest list in the editor, with sample guests (no session needed). ?status=draft shows the unpublished warning. */
export default async function DevGuestsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  return <Demo published={params.status !== "draft"} />;
}
