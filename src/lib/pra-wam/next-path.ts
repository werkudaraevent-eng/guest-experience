/**
 * Only employee app pages (WAM, WAM 2026, Booking Ruangan, Wellbeing/WLM, WG People, WG Coffee)
 * are allowed as the place to go after signing in; never a sign-in/password page or traversal.
 */
export function safePraWamNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value) || /%2e/i.test(value)) return null;
  let parsed: URL;
  try { parsed = new URL(value, "http://journey.local"); } catch { return null; }
  if (parsed.origin !== "http://journey.local") return null;
  const path = parsed.pathname;
  if (/(?:^|\/)\.\.?(?:\/|$)/.test(value.split(/[?#]/)[0])) return null;
  if (!/^\/(?:wam|wam2026|booking|wlm|wellbeing|people|coffee)(?:\/|$)/.test(path)) return null;
  if (/^\/(?:wam\/login|wam\/masuk|wam\/acara\/masuk|wam2026\/masuk|wlm\/masuk|wellbeing\/masuk|booking\/masuk|booking\/password-baru|people\/masuk|people\/password-baru|coffee\/masuk|coffee\/ga\/masuk|coffee\/password-baru)(?:\/|$)/.test(path)) return null;
  return value;
}
