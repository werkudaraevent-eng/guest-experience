import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { GET } from "@/app/booking/manifest.webmanifest/route";
import { appLooks } from "@/components/admin/shared/event-look";
import { bookingPath } from "@/lib/routes";

const inPublic = (path: string) => existsSync(fileURLToPath(new URL(`../../../public${path}`, import.meta.url)));

it("installs with its own logo: icons that exist, large enough for a home screen", async () => {
  const { icons } = await GET().json() as { icons: { src: string; sizes: string; purpose: string }[] };
  expect(icons.map(icon => `${icon.sizes} ${icon.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  for (const icon of icons) expect(inPublic(icon.src), icon.src).toBe(true);
  for (const name of ["logo.svg", "apple-touch-icon.png"]) expect(inPublic(bookingPath.icon(name)), name).toBe(true);
});

it("shows the same logo in the admin menu", () => {
  expect(appLooks.booking.logo).toBe(bookingPath.icon("icon-192.png"));
});
