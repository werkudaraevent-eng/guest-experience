"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import css from "./frame.module.css";

/**
 * A small QR in the corner of an album photo on the TV or the wall (11 Dec 2026): scanning it opens the album's page, so anyone
 * watching can send a photo straight away, without the panitia sharing the code. `path`: the album's page on this site.
 */
export function UploadQr({ path, label }: { path: string; label: string }) {
  const [svg, setSvg] = useState("");
  const [address, setAddress] = useState("");
  useEffect(() => {
    const url = new URL(path, window.location.origin).toString();
    let live = true;
    void QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#2a0710", light: "#00000000" } }).then(code => {
      if (live) { setSvg(code); setAddress(url.replace(/^https?:\/\//, "")); }
    }).catch(() => undefined);
    return () => { live = false; };
  }, [path]);
  if (!svg) return null;
  return <span className={css.upload}>
    <span className={css.uploadCode} dangerouslySetInnerHTML={{ __html: svg }} />
    <span className={css.uploadText}><span className={css.uploadLabel}>{label}</span><span className={css.uploadAddress}>{address}</span></span>
  </span>;
}
