"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { tvAdminPath } from "@/lib/routes";
import { ScreenControl } from "./ScreenControl";
import { ScreenDisplay } from "./ScreenDisplay";
import { adminScreenSource, demoScreenSource, publicScreenSource } from "./source";

/* The panel and the screen with their source made once on the page (15 Des 2026). */
export function AdminScreenControl({ id, displayUrl, screens }: { id: string; displayUrl: string; screens: { id: string; title: string; slug: string }[] }) {
  const router = useRouter();
  const source = useMemo(() => adminScreenSource(id), [id]);
  return <ScreenControl source={source} displayUrl={displayUrl} embedded
    switcher={{ current: id, screens, go: next => router.push(tvAdminPath.event(next)), listHref: tvAdminPath.events }} />;
}
export function PublicScreenDisplay({ slug }: { slug: string }) {
  const source = useMemo(() => publicScreenSource(slug), [slug]);
  return <ScreenDisplay source={source} />;
}
export function DemoScreenControl({ displayPath }: { displayPath: string }) {
  const source = useMemo(() => demoScreenSource(), []);
  return <ScreenControl source={source} displayUrl={displayPath} />;
}
export function DemoScreenDisplay() {
  const source = useMemo(() => demoScreenSource(), []);
  return <ScreenDisplay source={source} />;
}
