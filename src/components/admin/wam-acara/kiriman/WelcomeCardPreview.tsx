import { WelcomeCard } from "@/components/main-wam/peserta/selamat-datang/WelcomeCard";
import { mainWamFontVars } from "@/components/main-wam/theme/font";
import type { WelcomeText } from "@/lib/main-wam/kiriman";
import css from "./kiriman.module.css";

/** The room card as people read it, in the app's own type, without the app's theme root (that one repaints the page behind it). */
export function WelcomeCardPreview({ name, text }: { name: string; text: WelcomeText }) {
  return <div className={`${mainWamFontVars} ${css.cardPreview}`} role="group" aria-label={`Pratinjau kartu, dengan nama contoh ${name}`}>
    <WelcomeCard name={name} text={text} heading="p" />
  </div>;
}
