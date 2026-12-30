import { ShellChrome } from "@/components/main-wam/shell";
import css from "@/components/main-wam/peserta/award-night/film.module.css";

/** The invitation while it loads: its night at once, with no flash of the light frame. */
export default function Loading() {
  return <>
    <ShellChrome hideTopBar hideNav />
    <div className={css.stage} role="status" aria-label="Menyiapkan undangan" />
  </>;
}
