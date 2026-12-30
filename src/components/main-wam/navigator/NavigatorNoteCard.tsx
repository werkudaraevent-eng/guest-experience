"use client";

import { noteChange } from "@/lib/main-wam/changes";
import { useCallback, useEffect, useRef, useState } from "react";
import { NotebookPen } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Button, Card, CardHead, SrOnly, Text, TextField } from "@/components/main-wam/ui";
import { NAVIGATOR_NOTE_MAX, type NavigatorNoteState } from "@/lib/main-wam/navigator-catatan";
import { mainWamApi } from "@/lib/routes";
import css from "./navigator.module.css";

/** How long after the last keystroke the note is saved. */
export const NOTE_SAVE_DELAY_MS = 800;

type Status = "idle" | "saving" | "saved" | "failed";

/**
 * Catatanku on Detail sesi (Navigator WAM, prototipe layar 2): a private note per session that saves itself a
 * moment after typing stops (and when the field is left or the sheet closes), and says "Tersimpan". Saves go
 * one after another, so an older text never lands after a newer one. Before the migration, or when the note
 * could not be read, a short line stands in for the field (an empty field could overwrite a note that is there).
 */
export function NavigatorNoteCard({ sessionId, initial }: { sessionId: string; initial: NavigatorNoteState }) {
  const t = useT();
  return <Card as="section" aria-label={t("navigator.catatan.title")}>
    <CardHead icon={NotebookPen} title={t("navigator.catatan.title")} sub={t("navigator.catatan.private")} />
    {initial.state === "ready"
      ? <NoteField sessionId={sessionId} initialBody={initial.body} />
      : <Text variant="body-small" color="2">{t(initial.state === "waiting" ? "navigator.catatan.waiting" : "navigator.catatan.readFailed")}</Text>}
  </Card>;
}

function NoteField({ sessionId, initialBody }: { sessionId: string; initialBody: string }) {
  const t = useT();
  const [body, setBody] = useState(initialBody);
  const [status, setStatus] = useState<Status>(initialBody ? "saved" : "idle");
  const saved = useRef(initialBody);
  const latest = useRef(initialBody);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);

  const put = useCallback(async (text: string): Promise<boolean> => {
    noteChange("PUT");
    try {
      const response = await fetch(mainWamApi.navigatorNote(sessionId), {
        method: "PUT", credentials: "same-origin", cache: "no-store", keepalive: true,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: text }),
      });
      noteChange("PUT");
      const result = await response.json().catch(() => null) as { ok?: unknown } | null;
      if (response.status === 401 && alive.current) window.location.reload();
      return response.ok && result?.ok === true;
    } catch { return false; }
  }, [sessionId]);

  /** Saves what is in the field now, after any save still on its way. */
  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    queue.current = queue.current.then(async () => {
      const text = latest.current;
      if (text === saved.current) { if (alive.current) setStatus(text.trim() ? "saved" : "idle"); return; }
      if (alive.current) setStatus("saving");
      const ok = await put(text);
      if (ok) saved.current = text;
      // A newer text is waiting for its own save: that one says how it went.
      if (alive.current && latest.current === text) setStatus(ok ? (text.trim() ? "saved" : "idle") : "failed");
    });
  }, [put]);

  // Leaving the sheet with typing not saved yet: save it on the way out (keepalive).
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (timer.current) flush();
    };
  }, [flush]);

  const onChange = (text: string) => {
    setBody(text);
    latest.current = text;
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, NOTE_SAVE_DELAY_MS);
  };

  const statusText = status === "saving" ? t("navigator.catatan.saving") : status === "saved" ? t("navigator.catatan.saved") : status === "failed" ? t("navigator.catatan.failed") : "";
  return <>
    <TextField multiline className={css.noLabel} label={<SrOnly>{t("navigator.catatan.label")}</SrOnly>} rows={4}
      value={body} maxLength={NAVIGATOR_NOTE_MAX} showCount placeholder={t("navigator.catatan.placeholder")}
      onChange={event => onChange(event.target.value)} onBlur={() => { if (timer.current) flush(); }}
      help={<span role="status" aria-live="polite">{statusText}</span>} />
    {status === "failed" && <Button variant="text" size="m" className={css.retry} onClick={flush}>{t("navigator.catatan.retry")}</Button>}
  </>;
}
