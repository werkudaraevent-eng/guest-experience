"use client";

import { useSyncExternalStore } from "react";
import { Snowflake } from "lucide-react";
import { SNOW_EVENT, SNOW_KEY, snowOff } from "./Snowfall";
import own from "../akun.module.css";
import styles from "../pra-wam.module.css";

const subscribe = (change: () => void) => { window.addEventListener(SNOW_EVENT, change); return () => window.removeEventListener(SNOW_EVENT, change); };

/**
 * Pengaturan → Tampilan, while the theme is Natal (3 Des 2026): "Salju turun" on or off on this
 * device; the snow stops or starts at once, without reloading.
 */
export function SnowSwitch() {
  const on = useSyncExternalStore(subscribe, () => !snowOff(), () => true);
  function flip() {
    try { if (on) localStorage.setItem(SNOW_KEY, "mati"); else localStorage.removeItem(SNOW_KEY); } catch { /* storage blocked: nothing to keep */ }
    window.dispatchEvent(new Event(SNOW_EVENT));
  }
  return <div className={own.group}>
    <label className={own.choiceRow}>
      <span className={styles.tile} aria-hidden><Snowflake /></span>
      <span className={own.rowText}><strong>Salju turun</strong><small>Hiasan tema Natal di perangkat ini</small></span>
      <input type="checkbox" role="switch" className={own.snowToggle} checked={on} onChange={flip} />
    </label>
  </div>;
}
