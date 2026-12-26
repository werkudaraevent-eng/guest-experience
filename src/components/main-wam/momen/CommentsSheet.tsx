"use client";

import { useEffect, useState } from "react";
import { Flag } from "lucide-react";
import { useKnown, useT } from "@/components/main-wam/i18n";
import { Banner, Button, IconButton, Sheet, Skeleton, TextField, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import type { FeedPhoto, PhotoComment } from "@/lib/main-wam/momen/types";
import { SAMPLE_MOMEN_COMMENTS } from "@/lib/main-wam/sample-v2";
import { COMMENT_REPORT_REASONS, type CommentReportReason } from "@/lib/main-wam/types";
import { mainWamApi } from "@/lib/routes";
import css from "./comments-sheet.module.css";

type CommentRow = { id: string; author: string; time: string; body: string; replyTo?: string | null; mine?: boolean };

/** Module-level store for demo preview so Timeline and Instan share the same comments in memory. */
const demoStore = new Map<string, CommentRow[]>();

function readDemoComments(photoId: string): CommentRow[] {
  let list = demoStore.get(photoId);
  if (!list) {
    list = SAMPLE_MOMEN_COMMENTS.map(item => ({
      id: item.id,
      author: item.author,
      time: item.time,
      body: item.body,
      replyTo: "replyTo" in item ? item.replyTo : null,
    }));
    demoStore.set(photoId, list);
  }
  return list;
}

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso)).replace(":", ".");
  } catch {
    return "";
  }
}

function mapComment(comment: PhotoComment): CommentRow {
  return {
    id: comment.id,
    author: comment.author.name,
    time: formatTime(comment.createdAt),
    body: comment.body,
    replyTo: comment.replyTo ?? null,
    mine: comment.mine,
  };
}

/**
 * Shared comments sheet for both Timeline (MomenFeed) and Instan (MomenStack).
 * In demo mode, comments are kept in an in-memory map shared across both views.
 */
export function CommentsSheet({ open, onClose, photo, me, demo = false, onCountChange }: {
  open: boolean;
  onClose: () => void;
  photo: FeedPhoto | null;
  me?: { name: string; photo: string | null } | null;
  demo?: boolean;
  onCountChange?: (photoId: string, count: number) => void;
}) {
  const t = useT();
  const known = useKnown();
  const toast = useToast();
  const [loaded, setLoaded] = useState<{ photoId: string; state: "memuat" | "siap" | "gagal"; rows: CommentRow[]; error: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Laporkan komentar: the comment whose reasons are open, and the ones reported from this sheet.
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const wanted = open && photo ? photo.id : null;

  /* eslint-disable react-hooks/set-state-in-effect -- fetch or sync demo comments when the sheet opens */
  useEffect(() => {
    if (!wanted) return;
    setDraft("");
    setReporting(null);
    if (demo) {
      setLoaded({ photoId: wanted, state: "siap", rows: [...readDemoComments(wanted)], error: "" });
      return;
    }
    let cancelled = false;
    setLoaded({ photoId: wanted, state: "memuat", rows: [], error: "" });
    praWamRequest<{ comments: PhotoComment[] }>(mainWamApi.photoComments(wanted))
      .then(({ data }) => {
        if (cancelled) return;
        const rows = data.comments.map(mapComment);
        setLoaded({ photoId: wanted, state: "siap", rows, error: "" });
        onCountChange?.(wanted, rows.length);
      })
      .catch(error => {
        if (cancelled) return;
        setLoaded({ photoId: wanted, state: "gagal", rows: [], error: known(errorText(error)) });
      });
    return () => { cancelled = true; };
  }, [wanted, demo, attempt, known, onCountChange]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const current = loaded && loaded.photoId === wanted ? loaded : null;
  const rows = current?.rows ?? [];

  async function submit() {
    if (!photo || !draft.trim() || sending) return;
    const text = draft.trim();
    if (demo) {
      const next: CommentRow[] = [
        ...readDemoComments(photo.id),
        { id: `c-${Date.now()}`, author: me?.name ?? "Peserta", time: "Baru saja", body: text, mine: true },
      ];
      demoStore.set(photo.id, next);
      setLoaded({ photoId: photo.id, state: "siap", rows: next, error: "" });
      setDraft("");
      onCountChange?.(photo.id, next.length);
      toast.show({ text: "Komentar ditambahkan", tone: "success" });
      return;
    }
    setSending(true);
    try {
      const { data } = await praWamRequest<{ comment: PhotoComment; count: number }>(
        mainWamApi.photoComments(photo.id),
        { method: "POST", json: { body: text } },
      );
      const added = mapComment(data.comment);
      setLoaded(prev => {
        const list = prev && prev.photoId === photo.id ? [...prev.rows, added] : [added];
        return { photoId: photo.id, state: "siap", rows: list, error: "" };
      });
      setDraft("");
      onCountChange?.(photo.id, data.count);
      toast.show({ text: "Komentar terkirim", tone: "success" });
    } catch (error) {
      toast.show({ text: known(errorText(error)), tone: "error" });
    } finally {
      setSending(false);
    }
  }

  async function report(commentId: string, reason: CommentReportReason) {
    if (!photo || reportBusy) return;
    setReportBusy(true);
    try {
      if (!demo) await praWamRequest(mainWamApi.commentReport(photo.id, commentId), { method: "POST", json: { reason } });
      setReported(current => new Set(current).add(commentId));
      setReporting(null);
      toast.show({ text: t("momen.reportSent"), tone: "success" });
    } catch (error) {
      toast.show({ text: known(errorText(error)), tone: "error" });
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => { setDraft(""); onClose(); }}
      title="Komentar"
      subtitle={photo ? `Oleh ${photo.mine ? "Kamu" : photo.owner.name}` : undefined}
    >
      {current?.state === "memuat" && (
        <div className={css.skeleton} role="status" aria-label="Memuat komentar">
          {[0, 1, 2].map(idx => (
            <div key={idx} className={css.skeletonRow}>
              <Skeleton shape="line" width="35%" />
              <Skeleton shape="line" width={`${65 + idx * 8}%`} />
            </div>
          ))}
        </div>
      )}
      {current?.state === "gagal" && (
        <div className={css.errorBox}>
          <Banner tone="error">{current.error || "Komentar belum bisa dimuat."}</Banner>
          <Button variant="tonal" size="m" onClick={() => setAttempt(v => v + 1)}>Coba lagi</Button>
        </div>
      )}
      {current?.state === "siap" && (
        <div>
          {rows.length === 0 ? (
            <p className={css.empty}>Belum ada komentar. Jadilah yang pertama menanggapi.</p>
          ) : (
            rows.map(item => (
              <div key={item.id} className={css.row}>
                <div className={css.meta}>
                  <span className={css.author}>{item.author}{item.replyTo ? ` membalas ${item.replyTo}` : ""}</span>
                  <span className={css.time}>{item.time}</span>
                </div>
                <div className={css.words}>
                  <p className={css.body}>{item.body}</p>
                  {!item.mine && !reported.has(item.id) && (
                    <IconButton icon={<Flag />} label={t("momen.comment.report", { name: item.author })} aria-expanded={reporting === item.id}
                      onClick={() => setReporting(current => (current === item.id ? null : item.id))} className={css.flag} />
                  )}
                </div>
                {reported.has(item.id) && <span className={css.time}>{t("momen.comment.reported")}</span>}
                {reporting === item.id && (
                  <div className={css.report}>
                    <span className={css.reportWhy}>{t("momen.comment.why")}</span>
                    <div className={css.reasons} role="group" aria-label={t("momen.comment.why")}>
                      {COMMENT_REPORT_REASONS.map(reason => (
                        <Button key={reason} size="m" variant="secondary" disabled={reportBusy} onClick={() => void report(item.id, reason)}>{t(`momen.comment.reason.${reason}`)}</Button>
                      ))}
                    </div>
                    <span className={css.time}>{t("momen.onlyCommittee")}</span>
                  </div>
                )}
              </div>
            ))
          )}
          <div className={css.form}>
            <div className={css.field}>
              <TextField
                label="Tulis komentar"
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="Bagikan tanggapanmu"
                disabled={sending}
              />
            </div>
            <Button size="m" onClick={() => void submit()} disabled={!draft.trim() || sending}>Kirim</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
