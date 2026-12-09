import { z } from "zod";

/** One upload link of an event's gallery (see supabase/migrations/journey/202612080002_gallery_upload_links.sql). */
export type UploadLink = {
  id: string; label: string; token: string; active: boolean;
  starts_at: string | null; expires_at: string | null; max_photos: number | null; auto_publish: boolean;
  /** Photos from this link go straight to the TV's "Foto acara". */
  to_tv: boolean;
  last_used_at: string | null; created_at: string;
  /** Photos uploaded through it so far. */
  photos: number;
};

export const uploadLinkInput = z.object({
  label: z.string().trim().min(1, "Beri nama tautan, misalnya Fotografer Budi.").max(80),
  starts_at: z.iso.datetime({ offset: true }).nullable().default(null),
  expires_at: z.iso.datetime({ offset: true }).nullable().default(null),
  max_photos: z.number().int().min(1).max(2000).nullable().default(null),
  auto_publish: z.boolean().default(false),
  to_tv: z.boolean().default(false),
});
export type UploadLinkInput = z.infer<typeof uploadLinkInput>;

export const uploadLinkPatch = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  active: z.boolean().optional(),
  starts_at: z.iso.datetime({ offset: true }).nullable().optional(),
  expires_at: z.iso.datetime({ offset: true }).nullable().optional(),
  max_photos: z.number().int().min(1).max(2000).nullable().optional(),
  auto_publish: z.boolean().optional(),
  to_tv: z.boolean().optional(),
}).refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });

export const settingsPatch = z.object({ guests_see_gallery: z.boolean().optional(), tv_enabled: z.boolean().optional() })
  .refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });

export const LINK_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** The upload page of a link: short and in English (10 Dec 2026; /unggah-foto/… before, which now redirects here). */
export const uploadPagePath = (token: string) => `/up/${token}`;

/** Why a link cannot be used right now, or null when it can. `used` is the photos it already took. */
export function linkProblem(link: Pick<UploadLink, "active" | "starts_at" | "expires_at" | "max_photos">, used: number, now = Date.now()): string | null {
  if (!link.active) return "Tautan ini sudah dinonaktifkan.";
  if (link.starts_at && now < Date.parse(link.starts_at)) return "Tautan ini belum dibuka.";
  if (link.expires_at && now > Date.parse(link.expires_at)) return "Tautan ini sudah berakhir.";
  if (link.max_photos !== null && used >= link.max_photos) return "Batas jumlah foto untuk tautan ini sudah tercapai.";
  return null;
}
