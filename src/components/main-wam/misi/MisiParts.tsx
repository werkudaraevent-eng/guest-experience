"use client";

import { Camera, Clock, MapPin, PersonStanding, Repeat, ShieldCheck, Tag, Users } from "lucide-react";
import { useLang } from "@/components/main-wam/i18n";
import { number } from "@/lib/main-wam/i18n";
import type { RequirementIcon } from "@/lib/main-wam/misi/missions";

const ICONS = { camera: Camera, "map-pin": MapPin, users: Users, clock: Clock, "shield-check": ShieldCheck, tag: Tag, pose: PersonStanding, repeat: Repeat } as const;

export function ReqIcon({ name }: { name: RequirementIcon }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden />;
}

/** Whole numbers the way the language writes them: "3.400" (id), "3,400" (en). */
export function useNum() {
  const { lang } = useLang();
  return (value: number) => number(lang, value);
}
