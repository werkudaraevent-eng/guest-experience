"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { WallScreen } from "@/components/wishing/WishingWall";
import { fileUrl, readScreen, watchScreen, writeScreen, type Scene, type ScreenState } from "./store";
import css from "./screen.module.css";

/** Moves the screen to the next scene (auto mode, or a video that ended). */
function advance(fromId: string) {
  const state = readScreen();
  if (state.live !== fromId || !state.scenes.length) return;
  const at = state.scenes.findIndex(scene => scene.id === fromId);
  writeScreen({ ...state, live: state.scenes[(at + 1) % state.scenes.length].id });
}

/**
 * The event screen (prototipe, 15 Des 2026): whatever scene the operator made live, full screen, switching within a moment.
 * In auto mode each scene stays its seconds; a video that does not loop plays to its end, then the next.
 */
export function ScreenDisplay() {
  const [state, setState] = useState<ScreenState | null>(null);
  useEffect(() => watchScreen(setState), []);
  const scene = state?.scenes.find(item => item.id === state.live) ?? null;

  useEffect(() => {
    if (!state?.auto || !scene || (scene.kind === "video" && !scene.loop)) return;
    const timer = window.setTimeout(() => advance(scene.id), Math.max(3, scene.seconds) * 1000);
    return () => window.clearTimeout(timer);
  }, [state?.auto, scene, state?.changedAt]);

  return <main className={css.display}>
    {scene ? <SceneView key={`${scene.id}-${scene.source}`} scene={scene} onEnd={() => advance(scene.id)} auto={!!state?.auto} />
      : <div className={css.idle}><p>Layar siap</p><span>Pilih adegan di panel operator</span></div>}
    <WallScreen />
  </main>;
}

function SceneView({ scene, onEnd, auto }: { scene: Scene; onEnd: () => void; auto: boolean }) {
  if (scene.kind === "video") return <StoredVideo id={scene.source} loop={!!scene.loop || !auto} onEnd={onEnd} />;
  if (scene.kind === "image") return <StoredImage id={scene.source} />;
  if (scene.kind === "album") return <iframe className={css.frame} src={scene.source} title={scene.title} />;
  if (scene.kind === "qr") return <QrScene address={scene.source} title={scene.title} caption={scene.caption} />;
  return <div className={css.text}><h1>{scene.title}</h1>{scene.caption && <p>{scene.caption}</p>}</div>;
}

function useFile(id: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null, live = true;
    void fileUrl(id).then(found => { made = found; if (live) setUrl(found); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  return url;
}

function StoredVideo({ id, loop, onEnd }: { id: string; loop: boolean; onEnd: () => void }) {
  const url = useFile(id);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = ref.current;
    if (!player || !url) return;
    player.muted = false;
    void player.play().catch(() => { player.muted = true; void player.play().catch(() => undefined); });
  }, [url]);
  if (!url) return null;
  return <video ref={ref} className={css.media} src={url} autoPlay playsInline loop={loop} onEnded={loop ? undefined : onEnd} />;
}

function StoredImage({ id }: { id: string }) {
  const url = useFile(id);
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
