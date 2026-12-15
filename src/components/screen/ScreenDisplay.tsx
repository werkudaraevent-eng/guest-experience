"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { WallScreen } from "@/components/wishing/WishingWall";
import type { Scene } from "@/lib/tv/event-screen";
import type { ScreenSource, ScreenView } from "./source";
import css from "./screen.module.css";

/**
 * The event screen (15 Des 2026): whatever scene the operator made live, full screen, switching within a moment.
 * In auto mode each scene stays its seconds; a video that does not loop plays to its end, then the next.
 */
export function ScreenDisplay({ source }: { source: ScreenSource }) {
  const [state, setState] = useState<ScreenView | null>(null);
  useEffect(() => source.watch(setState), [source]);
  const scene = state?.scenes.find(item => item.id === state.live) ?? null;
  const auto = !!state?.auto;

  useEffect(() => {
    if (!auto || !scene || (scene.kind === "video" && !scene.loop)) return;
    const timer = window.setTimeout(() => void source.advance(scene.id), Math.max(3, scene.seconds) * 1000);
    return () => window.clearTimeout(timer);
  }, [auto, scene, source]);

  return <main className={css.display}>
    {scene ? <SceneView key={`${scene.id}-${scene.file ?? scene.source}`} scene={scene} source={source} onEnd={() => void source.advance(scene.id)} auto={auto} />
      : <div className={css.idle}><p>{state ? state.title : "Layar siap"}</p><span>Pilih adegan di panel operator</span></div>}
    <WallScreen />
  </main>;
}

function SceneView({ scene, source, onEnd, auto }: { scene: Scene; source: ScreenSource; onEnd: () => void; auto: boolean }) {
  if (scene.kind === "video") return <StoredVideo scene={scene} source={source} loop={scene.loop || !auto} onEnd={onEnd} />;
  if (scene.kind === "image") return <StoredImage scene={scene} source={source} />;
  if (scene.kind === "album") return <iframe className={css.frame} src={scene.source} title={scene.title} />;
  if (scene.kind === "qr") return <QrScene address={scene.source} title={scene.title} caption={scene.caption} />;
  return <div className={css.text}><h1>{scene.title}</h1>{scene.caption && <p>{scene.caption}</p>}</div>;
}

function useFile(scene: Scene, source: ScreenSource) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null, live = true;
    void source.fileUrl(scene).then(found => { made = found; if (live) setUrl(found); });
    return () => { live = false; if (made?.startsWith("blob:")) URL.revokeObjectURL(made); };
  }, [scene, source]);
  return url;
}

function StoredVideo({ scene, source, loop, onEnd }: { scene: Scene; source: ScreenSource; loop: boolean; onEnd: () => void }) {
  const url = useFile(scene, source);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = ref.current;
    if (!player || !url) return;
    player.muted = false;
    void player.play().catch(() => { player.muted = true; void player.play().catch(() => undefined); });
  }, [url]);
  if (!url) return null;
  return <video ref={ref} className={css.media} src={url} autoPlay playsInline loop={loop} onEnded={loop ? undefined : onEnd} onError={loop ? undefined : onEnd} />;
}

function StoredImage({ scene, source }: { scene: Scene; source: ScreenSource }) {
  const url = useFile(scene, source);
  // eslint-disable-next-line @next/next/no-img-element -- a picture the operator picked
  return url ? <img className={css.media} src={url} alt="" /> : null;
}

function QrScene({ address, title, caption }: { address: string; title: string; caption: string }) {
  const [svg, setSvg] = useState("");
  const url = address.startsWith("/") ? `${typeof window === "undefined" ? "" : window.location.origin}${address}` : address;
  useEffect(() => {
    let live = true;
    void QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#111111", light: "#00000000" } }).then(code => { if (live) setSvg(code); });
    return () => { live = false; };
  }, [url]);
  return <div className={css.qr}>
    <div className={css.qrText}>
      <h1>{title}</h1>
      {caption && <p>{caption}</p>}
      <span>{url.replace(/^https?:\/\//, "")}</span>
    </div>
    <div className={css.qrCard} dangerouslySetInnerHTML={{ __html: svg }} />
  </div>;
}
