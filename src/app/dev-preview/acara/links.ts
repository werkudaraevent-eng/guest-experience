import type { AdminTab } from "@/lib/routes";

/**
 * The event menu in the dev previews (3 Dec 2026): each page goes to its own preview, so the menu can be
 * clicked through without an admin session. A page with no preview keeps its real admin link.
 */
export const eventPreviewLinks: { home: string; pages: Partial<Record<AdminTab, string>> } = {
  home: "/dev-preview/acara",
  pages: {
    edit: "/dev-preview/editor", invitations: "/dev-preview/undangan", responses: "/dev-preview/rsvp", checkin: "/dev-preview/checkin",
    beo: "/dev-preview/beo", gallery: "/dev-preview/galeri", donations: "/dev-preview/donasi", "donations-split": "/dev-preview/pembagian",
  },
};

/** Beranda's menu in the dev previews: Beranda, every event (to the editor preview) and Super admin. */
export const homePreviewLinks = { home: "/dev-preview/acara", event: "/dev-preview/editor", super: "/dev-preview/super" };
