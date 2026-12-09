import { permanentRedirect } from "next/navigation";
import { uploadPagePath } from "@/lib/gallery-links";

export const dynamic = "force-dynamic";

/** The old address of an upload link (before 10 Dec 2026): links already shared keep working at the short one. */
export default async function OldUploadPage({ params }: { params: Promise<{ token: string }> }) {
  permanentRedirect(uploadPagePath((await params).token));
}
