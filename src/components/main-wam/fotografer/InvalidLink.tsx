import { Link2Off } from "lucide-react";
import { EmptyState } from "@/components/main-wam/ui";
import type { Translate } from "@/lib/main-wam/i18n";
import css from "./portal.module.css";

/** "Tautan tidak berlaku": the one calm answer for a wrong, unknown, revoked or expired link. It says nothing about which. */
export function InvalidLink({ t }: { t: Translate }) {
  return <main className={css.page} data-testid="invalid-link">
    <EmptyState icon={<Link2Off />} title={t("fotografer.invalid.title")}>{t("fotografer.invalid.body")}</EmptyState>
  </main>;
}
