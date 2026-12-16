/** Shared brand suffix appended to every standalone app's OpenGraph `siteName`. */
export const JOURNEY_BRAND_SUFFIX = " - by Journey";

/** Formats an app or experience name for link previews: `<App Name> - by Journey`. */
export function byJourney(appName: string): string {
  const clean = appName.trim();
  if (!clean) return "Journey";
  return clean.endsWith(JOURNEY_BRAND_SUFFIX) ? clean : `${clean}${JOURNEY_BRAND_SUFFIX}`;
}
