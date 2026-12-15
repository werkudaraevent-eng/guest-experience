import { z } from "zod";

/*
 * Layar acara (15 Des 2026): an event screen with scenes in rundown order; the operator taps one and the screen shows it
 * within a moment. Pure, so the rules are tested.
 */
export const sceneKinds = ["video", "image", "qr", "album", "text"] as const;
export type SceneKind = (typeof sceneKinds)[number];
export const sceneKindLabels: Record<SceneKind, string> = { video: "Video", image: "Gambar", qr: "QR", album: "Wall / galeri", text: "Teks" };
/** A picture scene holds up to this many pictures; with more than one they turn by themselves. */
export const SCENE_PICTURES_MOST = 30;
export const SCREEN_SLUG = /^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/;
export const SCENE_FILE_BYTES = 200 * 1024 * 1024;
export const sceneFileTypes = { "video/mp4": "mp4", "video/webm": "webm", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type SceneFileMime = keyof typeof sceneFileTypes;

export type Scene = {
  id: string; kind: SceneKind; title: string; source: string; caption: string; seconds: number; loop: boolean;
  /** video: one file; image: one or more pictures (more than one turn every `seconds`). Where the screen loads each. */
  files: string[];
};
export type EventScreen = { id: string; slug: string; title: string; live: string | null; auto: boolean; changedAt: string; scenes: Scene[] };

const text = (most: number) => z.string().trim().max(most);
/** An address a scene opens: on this site (/up/ctl/wall) or https. */
const address = z.string().trim().max(300).refine(value => /^\/[A-Za-z0-9/_?=&.-]*$/.test(value) || /^https:\/\/\S+$/.test(value), "Alamat diawali / atau https://");

export const screenInputSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(SCREEN_SLUG, "Alamat 2 sampai 32 huruf kecil, angka, dan tanda minus."),
  title: text(80).min(1, "Isi nama layar."),
});
export const screenPatchSchema = z.object({
  live: z.uuid().nullable().optional(),
  auto: z.boolean().optional(),
  title: text(80).min(1).optional(),
  order: z.array(z.uuid()).max(200).optional(),
}).refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });
export const sceneInputSchema = z.object({
  kind: z.enum(sceneKinds),
  title: text(80).min(1, "Isi nama adegan."),
  source: z.union([z.literal(""), address]).default(""),
  caption: text(200).default(""),
  seconds: z.number().int().min(3).max(600).default(15),
  loop: z.boolean().default(true),
  files: z.array(z.object({
    mime: z.enum(Object.keys(sceneFileTypes) as [SceneFileMime, ...SceneFileMime[]], { message: "Pilih video MP4/WebM atau gambar JPG/PNG/WebP." }),
    size: z.number().int().min(1).max(SCENE_FILE_BYTES, "Berkas lebih dari 200 MB."),
  })).max(SCENE_PICTURES_MOST, `Paling banyak ${SCENE_PICTURES_MOST} gambar.`).default([]),
}).superRefine((scene, context) => {
  const needsFile = scene.kind === "video" || scene.kind === "image";
  if (needsFile && !scene.files.length) context.addIssue({ code: "custom", path: ["files"], message: "Pilih berkasnya." });
  if (scene.kind === "video" && scene.files.length > 1) context.addIssue({ code: "custom", path: ["files"], message: "Satu video per adegan." });
  if (needsFile && scene.files.some(file => !file.mime.startsWith(scene.kind === "video" ? "video/" : "image/"))) context.addIssue({ code: "custom", path: ["files"], message: "Jenis berkas tidak cocok." });
  if ((scene.kind === "qr" || scene.kind === "album") && !scene.source) context.addIssue({ code: "custom", path: ["source"], message: "Isi alamatnya." });
});
export type SceneInput = z.infer<typeof sceneInputSchema>;

/** How long a scene stays in auto mode: a slideshow shows each picture once. */
export const sceneSeconds = (scene: Pick<Scene, "kind" | "seconds" | "files">) => scene.seconds * (scene.kind === "image" ? Math.max(1, scene.files.length) : 1);

/** The scene after `live` in rundown order (the first after the last), or null with no scenes. */
export function nextScene(scenes: readonly { id: string }[], live: string | null): string | null {
  if (!scenes.length) return null;
  const at = scenes.findIndex(scene => scene.id === live);
  return scenes[(at + 1) % scenes.length].id;
}
