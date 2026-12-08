import { HOSTING_PATH, hostingPath } from "@/lib/routes";

/** A page of the app: /hosting, then plain segments only (no dot, no "%", no empty segment). */
const APP_PAGE = new RegExp(`^${HOSTING_PATH}(/[A-Za-z0-9_-]+)*$`);

/**
 * Where signing in may lead back to: the app's own pages only, never a sign-in page, another site
 * or another app. What the browser will really open must be that page (dot segments and anything
 * encoded are refused).
 */
export function safeHostingNext(value: string | null | undefined): string | null {
  if (!value || /[\\\s]/.test(value)) return null;
  const path = value.split(/[?#]/)[0];
  if (!APP_PAGE.test(path)) return null;
  try { if (new URL(value, "http://x").pathname !== path) return null; } catch { return null; }
  if ([hostingPath.login(), hostingPath.forgot, hostingPath.newPassword()].some(page => path === page || path.startsWith(`${page}/`))) return null;
  return value;
}
