"use client";

import { useState } from "react";
import { Copy, ExternalLink, Link2, Tv } from "lucide-react";
import type { LayarLink } from "@/lib/main-wam/layar";
import { absolute } from "@/lib/routes";
import css from "./game-admin.module.css";

/** The TV link of a screen: open it here, copy it for the TV, or (in Game dan WLM) replace the links of every screen. */
export function LayarCard({ link, busy, onReplace }: { link: LayarLink; busy?: boolean; onReplace?: () => void }) {
  const [copied, setCopied] = useState<"ya" | "gagal" | null>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(absolute(window.location.origin, link.path)); setCopied("ya"); } catch { setCopied("gagal"); }
  };
  return (
    <section className={css.card} aria-label={`Layar TV ${link.title}`}>
      <div className={css.cardHead}>
        <div>
          <h2 className={`${css.cardTitle} ${css.tvTitle}`}><Tv size={18} aria-hidden /> Layar TV {link.title}</h2>
          <p className={css.cardSub}>Buka tautan ini di TV atau laptop yang tersambung ke layar. Tidak perlu login, dan isinya berubah sendiri.</p>
        </div>
        <div className={css.tvActions}>
          <a className={css.primaryBtn} href={link.path} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> Buka layar</a>
          <button type="button" className={css.secondaryBtn} onClick={() => void copy()}><Copy size={16} aria-hidden /> Salin tautan</button>
          {onReplace && <button type="button" className={css.secondaryBtn} disabled={busy} onClick={onReplace}><Link2 size={16} aria-hidden /> Ganti tautan</button>}
        </div>
      </div>
      {copied && <p className={css.cardSub} role="status">{copied === "ya" ? "Tautan disalin. Siapa pun yang memegangnya bisa melihat layar ini." : "Tautan belum tersalin. Tekan Buka layar, lalu salin alamatnya dari browser."}</p>}
    </section>
  );
}
