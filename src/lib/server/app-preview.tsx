import { ImageResponse } from "next/og";
import { byJourney } from "@/lib/app-metadata";

export const APP_PREVIEW_SIZE = { width: 1080, height: 1080 } as const;

type PreviewTone = {
  bg: string;
  surface: string;
  accent: string;
  ink: string;
  muted: string;
};

type AppPreviewOptions = {
  appName: string;
  headline: string;
  subtitle: string;
  badge?: string;
  tone: PreviewTone;
};

/** Renders a clean square link-preview card with the app's own identity and `- by Journey`. */
export function appPreviewCard(options: AppPreviewOptions): ImageResponse {
  const { appName, headline, subtitle, badge, tone } = options;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 84,
          backgroundColor: tone.bg,
          color: tone.ink,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 26px",
              borderRadius: 999,
              backgroundColor: tone.surface,
              border: `2px solid ${tone.accent}`,
              fontSize: 28,
              fontWeight: 700,
              color: tone.accent,
              letterSpacing: 0.5,
            }}
          >
            {appName}
          </div>
          {badge ? (
            <div style={{ fontSize: 24, fontWeight: 600, color: tone.muted }}>
              {badge}
            </div>
          ) : (
            <div />
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ fontSize: 74, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5, color: tone.ink }}>
            {headline}
          </div>
          <div style={{ fontSize: 34, lineHeight: 1.4, color: tone.muted }}>
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 36,
            borderTop: `2px solid ${tone.surface}`,
            fontSize: 28,
            fontWeight: 600,
            color: tone.muted,
          }}
        >
          <div>Werkudara Group</div>
          <div style={{ color: tone.accent }}>{byJourney(appName)}</div>
        </div>
      </div>
    ),
    APP_PREVIEW_SIZE,
  );
}

/** Renders a simple square app icon (`icon.tsx` / `apple-icon.tsx`) with a monogram. */
export function appSquareIcon(monogram: string, tone: { bg: string; accent: string; ink: string }, size: number, rounded: boolean): ImageResponse {
  const fontSize = Math.round(size * 0.42);
  const borderWidth = Math.max(2, Math.round(size * 0.06));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: tone.bg,
          borderRadius: rounded ? Math.round(size * 0.24) : 0,
          border: `${borderWidth}px solid ${tone.accent}`,
          color: tone.ink,
          fontSize,
          fontWeight: 800,
          fontFamily: "sans-serif",
          letterSpacing: -1,
        }}
      >
        {monogram}
      </div>
    ),
    { width: size, height: size },
  );
}
