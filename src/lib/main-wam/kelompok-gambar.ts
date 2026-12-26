/*
 * Gambar standar tiap kelompok (owner, 26 Dec 2026): what a screen shows for a kelompok until its members upload their
 * own photo (kelompok-foto.ts), which then takes its place everywhere. The six teams are named after AI models, and each
 * picture is the name's own meaning on the team's colour (--mw-group-1..6): OPUS a grand piano, HAIKU an origami crane,
 * CARBON a diamond, NEON a neon tube, ASTRA a star, LUNA the full moon. Drawn for WAM with an image model: no logo of
 * the models' makers and no real person. Files: public/wam/tim/{slug}.webp (square) and {slug}-lebar.webp (3:2).
 */

const TEAM_SLUGS = ["opus", "haiku", "carbon", "neon", "astra", "luna"] as const;

/** A kelompok's standard picture by its number, or null when it has none (a seventh kelompok). `lebar`: 3:2, for the team card. */
export function teamPicture(number: number, shape: "kotak" | "lebar" = "kotak"): string | null {
  const slug = TEAM_SLUGS[number - 1];
  return slug ? `/wam/tim/${slug}${shape === "lebar" ? "-lebar" : ""}.webp` : null;
}

/** The uploaded photos' addresses by kelompok number; a kelompok without one is absent and shows its standard picture. */
export type TeamPhotoUrls = Readonly<Record<number, string>>;
