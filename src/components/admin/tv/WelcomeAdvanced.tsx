"use client";

import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { ConsoleButton } from "@/components/console";
import { WelcomeSlide } from "@/components/tv/TvTemplates";
import type { TvWelcomeDesign } from "@/lib/pra-wam/tv";
import { clampShift, signLayout, signShift, TV_SIGN_SCALE, TV_SIGN_SHIFT, welcomeWidth } from "@/lib/pra-wam/tv-sign";
import css from "./welcome-advanced.module.css";

/** What the preview says: a guest's name, the company under it, and the hours and place (shown on the sign too). */
export type WelcomeSample = { name: string; note: string; hours?: string; place?: string };
export type WelcomeSetting = { shift: number; scale: number };

/** "Naik 3", "Turun 5", or "Bawaan" for 0. */
const shiftText = (shift: number) => (shift === 0 ? "Bawaan" : shift < 0 ? `Naik ${-shift}` : `Turun ${shift}`);

/** The welcome as it looks on a TV lying down (16:9) and one standing up (9:16), drawn by the board's own slide, live. */
export function WelcomePreview({ sample, design, setting, label = true }: { sample: WelcomeSample; design: TvWelcomeDesign; setting: WelcomeSetting; label?: boolean }) {
  const welcome = { id: "contoh", name: sample.name || "Nama tamu", greeting: "Selamat datang", note: sample.note, hours: sample.hours ?? "", place: sample.place ?? "", image: "" };
  const view = (orientation: "mendatar" | "tegak", name: string) => <figure className={css.view}>
    <div className={css.host} data-orientation={orientation} role="img" aria-label={`Tampilan ${name}`}>
      {/* The box's shorter side is 100 units: 16:9 is 177.8 wide, 9:16 is 100. */}
      <WelcomeSlide welcome={welcome} design={design} shift={setting.shift} scale={setting.scale} width={welcomeWidth(orientation === "mendatar" ? (100 * 16) / 9 : 100)} contained />
    </div>
    {label && <figcaption>{name}</figcaption>}
  </figure>;
  return <div className={css.pair}>{view("mendatar", "Mendatar 16:9")}{view("tegak", "Tegak 9:16")}</div>;
}

/**
 * Edit lanjutan: moves the words up or down and sets their size, and shows the slide on a TV lying
 * down and on one standing up as it goes. It opens by itself when something is already set by hand.
 * `sample` is what the preview writes: the row's own words, or an example for a row fed by visits.
 */
export function WelcomeAdvanced({ id, sample, design, setting, onChange, disabled = false, note }: {
  id: string; sample: WelcomeSample; design: TvWelcomeDesign; setting: WelcomeSetting; onChange: (next: WelcomeSetting) => void; disabled?: boolean; note?: string;
}) {
  const own = setting.shift !== 0 || setting.scale !== 100;
  // On the sign the words move only as far as the sign's middle leaves them room (never over its picture); the other designs have none to keep clear of.
  const room = design === "werkudara" ? signLayout({ name: sample.name || "Nama tamu", note: sample.note, facts: !!(sample.hours || sample.place), scale: setting.scale }).room : TV_SIGN_SHIFT.max;
  const shift = design === "werkudara" ? signShift(setting.shift, room) : clampShift(setting.shift);
  return <details className={css.advanced} open={own || undefined}>
    <summary><SlidersHorizontal size={18} aria-hidden />Edit lanjutan: letak dan ukuran tulisan</summary>
    <div className={css.body}>
      <p className={css.hint}>{note ?? "Geser tulisan naik atau turun dan atur ukurannya. Pratinjau di bawah ikut berubah, untuk TV mendatar dan TV tegak."}</p>
      <div className={css.controls}>
        <div className={css.control}>
          <div className={css.controlHead}><label htmlFor={`${id}-naik`}>Naik / turun</label><span className={css.value}>{shiftText(shift)}</span></div>
          <input id={`${id}-naik`} className={css.range} type="range" min={-room} max={room} step={TV_SIGN_SHIFT.step} value={shift} disabled={disabled || room === 0}
            aria-describedby={room === 0 ? `${id}-penuh` : undefined} onChange={event => onChange({ ...setting, shift: Number(event.target.value) })} />
          <div className={css.ends} aria-hidden="true"><span>Naik</span><span>Turun</span></div>
          {room === 0 && <p id={`${id}-penuh`} className={css.hint}>Tulisan sudah memenuhi ruang di tengah tanda, jadi belum bisa digeser. Kecilkan ukuran tulisan dulu.</p>}
        </div>
        <div className={css.control}>
          <div className={css.controlHead}><label htmlFor={`${id}-ukuran`}>Ukuran tulisan</label><span className={css.value}>{setting.scale === 100 ? "Bawaan" : `${setting.scale}%`}</span></div>
          <input id={`${id}-ukuran`} className={css.range} type="range" min={TV_SIGN_SCALE.min} max={TV_SIGN_SCALE.max} step={TV_SIGN_SCALE.step} value={setting.scale} disabled={disabled}
            onChange={event => onChange({ ...setting, scale: Number(event.target.value) })} />
          <div className={css.ends} aria-hidden="true"><span>Lebih kecil</span><span>Lebih besar</span></div>
        </div>
        <ConsoleButton className={css.reset} icon={<RotateCcw size={18} aria-hidden />} disabled={disabled || !own} onClick={() => onChange({ shift: 0, scale: 100 })}>Kembalikan ke bawaan</ConsoleButton>
      </div>
      <WelcomePreview sample={sample} design={design} setting={setting} />
    </div>
  </details>;
}
