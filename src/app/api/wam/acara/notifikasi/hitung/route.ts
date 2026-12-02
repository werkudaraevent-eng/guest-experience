import { handle, success } from "@/lib/server/http";
import { requireMainWamApi } from "@/lib/server/main-wam/gate";
import { unreadCount } from "@/lib/server/pra-wam/announcements";

export const dynamic = "force-dynamic";

/**
 * GET: how many notifications the person has not read yet. Light on purpose: the service worker asks
 * it when a push arrives, to set the app icon's badge (navigator.setAppBadge) without loading the inbox.
 */
export async function GET() {
  return handle(async () => {
    const { viewer } = await requireMainWamApi();
    return success({ unread: await unreadCount(viewer.id).catch(() => 0) }, "Siap.");
  });
}
