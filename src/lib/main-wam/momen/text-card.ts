/**
 * Pure text-card presets, quote fonts, and 4:5 JPEG generator ("kata-kata yang jadi foto") for Momen.
 * Preset hex colours live in lib/ (outside src/components/main-wam/) so UI token rules stay strict.
 */

export type TextCardPresetId = "merah" | "krem" | "malam" | "emas" | "hijau" | "terakota";

export type TextCardPreset = {
  id: TextCardPresetId;
  label: string;
  bg: string;
  fg: string;
  accent: string;
};

export const TEXT_CARD_PRESETS: readonly TextCardPreset[] = [
  { id: "merah", label: "Merah", bg: "#B82A14", fg: "#FFF8F2", accent: "#FFD6C4" },
  { id: "krem", label: "Krem", bg: "#FBF4E9", fg: "#2B1D14", accent: "#B82A14" },
  { id: "malam", label: "Malam", bg: "#1B1E28", fg: "#F8F6F2", accent: "#E7B44D" },
  { id: "emas", label: "Emas", bg: "#E7B44D", fg: "#261B0A", accent: "#6E470A" },
  { id: "hijau", label: "Hijau", bg: "#1E513A", fg: "#F5FBF6", accent: "#B9E3C8" },
  { id: "terakota", label: "Terakota", bg: "#8F3D29", fg: "#FFF5EE", accent: "#F2C7AE" },
];

export const DEFAULT_TEXT_CARD_PRESET: TextCardPresetId = "merah";

export function textCardPreset(id: TextCardPresetId): TextCardPreset {
  return TEXT_CARD_PRESETS.find(item => item.id === id) ?? TEXT_CARD_PRESETS[0];
}

export type TextCardFontId = "editorial" | "puitis" | "hangat" | "modern" | "tegas" | "mesin";

export type TextCardFont = {
  id: TextCardFontId;
  label: string;
  family: string;
  weight: number;
  italic: boolean;
  uppercase: boolean;
  letterSpacing: string;
};

/** 6 quote styles powered by the app's bundled @fontsource fonts (src/app/layout.tsx) plus monospace. */
export const TEXT_CARD_FONTS: readonly TextCardFont[] = [
  { id: "editorial", label: "Playfair", family: '"Playfair Display", Georgia, serif', weight: 600, italic: false, uppercase: false, letterSpacing: "0em" },
  { id: "puitis", label: "Cormorant", family: '"Cormorant Garamond", Georgia, serif', weight: 600, italic: true, uppercase: false, letterSpacing: "0.01em" },
  { id: "hangat", label: "Lora", family: '"Lora", Georgia, serif', weight: 600, italic: false, uppercase: false, letterSpacing: "0em" },
  { id: "modern", label: "Poppins", family: '"Poppins", "Inter", system-ui, sans-serif', weight: 600, italic: false, uppercase: false, letterSpacing: "-0.01em" },
  { id: "tegas", label: "Montserrat", family: '"Montserrat", system-ui, sans-serif', weight: 700, italic: false, uppercase: true, letterSpacing: "0.06em" },
  { id: "mesin", label: "Mesin", family: '"Courier New", ui-monospace, monospace', weight: 700, italic: false, uppercase: false, letterSpacing: "0.01em" },
];

export const DEFAULT_TEXT_CARD_FONT: TextCardFontId = "editorial";

export function textCardFont(id: TextCardFontId): TextCardFont {
  return TEXT_CARD_FONTS.find(item => item.id === id) ?? TEXT_CARD_FONTS[0];
}

/**
 * Wrap freeform text into lines for a 4:5 card.
 * Preserves manual newlines and limits output to `maxLines` lines.
 */
export function wrapTextLines(text: string, maxChars = 24, maxLines = 8): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length && lines.length < maxLines) lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        if (word.length > maxChars) {
          for (let i = 0; i < word.length && lines.length < maxLines; i += maxChars) {
            lines.push(word.slice(i, i + maxChars));
          }
        } else {
          current = word;
        }
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        if (lines.length >= maxLines) return lines;
        current = word;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    if (lines.length >= maxLines) return lines;
  }

  return lines;
}

/**
 * Render a styled 1080×1350 (4:5) JPEG quote card from user text on a canvas.
 */
export async function renderTextCardFile(
  text: string,
  presetId: TextCardPresetId = DEFAULT_TEXT_CARD_PRESET,
  fontId: TextCardFontId = DEFAULT_TEXT_CARD_FONT,
  takenAt?: string,
): Promise<File> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Tulis kata-kata dulu sebelum lanjut.");
  const preset = textCardPreset(presetId);
  const font = textCardFont(fontId);

  try { await document.fonts?.ready; } catch { /* render with fallback font if Fonts API unavailable */ }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kanvas belum siap di perangkat ini.");

  // Background fill
  ctx.fillStyle = preset.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative inner border
  ctx.strokeStyle = preset.accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 4;
  ctx.strokeRect(64, 64, width - 128, height - 128);
  ctx.globalAlpha = 1;

  // Dynamic font size & wrapping based on text length and style
  const renderText = font.uppercase ? trimmed.toUpperCase() : trimmed;
  const baseSize = renderText.length <= 45 ? 82 : renderText.length <= 100 ? 64 : 50;
  const fontSize = font.uppercase ? Math.round(baseSize * 0.86) : font.id === "puitis" ? Math.round(baseSize * 1.1) : baseSize;
  const maxChars = renderText.length <= 45 ? (font.uppercase ? 14 : 16) : renderText.length <= 100 ? (font.uppercase ? 18 : 22) : (font.uppercase ? 22 : 26);
  const lineHeight = Math.round(fontSize * 1.3);
  const lines = wrapTextLines(renderText, maxChars, 9);

  // Small accent divider above text
  const blockHeight = lines.length * lineHeight;
  const startY = Math.round((height - blockHeight) / 2);
  ctx.fillStyle = preset.accent;
  ctx.fillRect(Math.round((width - 84) / 2), Math.max(180, startY - 72), 84, 6);

  // Main centered quote text
  ctx.fillStyle = preset.fg;
  ctx.font = `${font.italic ? "italic " : ""}${font.weight} ${fontSize}px ${font.family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, startY + index * lineHeight + lineHeight / 2, width - 180);
  });

  // Footer stamp
  const dateLabel = (() => {
    if (!takenAt) return "WAM 2026 · KOTA BATU";
    try {
      const time = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(new Date(takenAt)).replace(":", ".");
      return `WAM 2026 · KOTA BATU · ${time}`;
    } catch {
      return "WAM 2026 · KOTA BATU";
    }
  })();
  ctx.fillStyle = preset.accent;
  ctx.globalAlpha = 0.85;
  ctx.font = `700 28px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText(dateLabel, width / 2, height - 116);
  ctx.globalAlpha = 1;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      result => (result ? resolve(result) : reject(new Error("Gagal membuat kartu teks."))),
      "image/jpeg",
      0.92,
    );
  });
  return new File([blob], "status-momen.jpg", { type: "image/jpeg" });
}
