"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, ChevronRight, Grid2x2, Heart, Images, MessageCircle, PartyPopper, Smile, Sparkles, ThumbsUp } from "lucide-react";
import { ShellActions } from "@/components/main-wam/shell";
import { Avatar, Button, EmptyState, PhotoFill, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { SAMPLE_MOMEN_COMMENTS } from "@/lib/main-wam/sample-v2";
import type { FeedPhoto } from "@/lib/main-wam/momen/types";
import { mainWamPath } from "@/lib/routes";
import { MomenStack, type MomenStackProps } from "./MomenStack";
import css from "./momen-timeline.module.css";

type ViewMode = "timeline" | "instan";
type ReactionKey = "suka" | "tepuk" | "keren" | "lucu";
type CommentItem = { id: string; author: string; time: string; body: string; replyTo?: string };

const REACTIONS: { key: ReactionKey; label: string; Icon: typeof Heart }[] = [
  { key: "suka", label: "Suka", Icon: Heart },
  { key: "tepuk", label: "Tepuk tangan", Icon: PartyPopper },
  { key: "keren", label: "Keren", Icon: Sparkles },
  { key: "lucu", label: "Lucu", Icon: Smile },
];

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(":", ".");
  } catch {
    return "";
  }
}

/**
 * Momen (FigCraft halaman 13): sakelar Timeline (bawaan) atau Instan, tanpa mode Galeri.
 * Timeline menampilkan kartu posting dengan reaksi 4 pilihan, sheet komentar, dan tautan Mozaik.
 * Instan memakai kembali tumpukan swipe MomenStack yang sudah ada.
 */
export function MomenFeed(props: MomenStackProps & { initialView?: ViewMode }) {
  const [view, setView] = useState<ViewMode>(props.initialView ?? "timeline");
  const [picked, setPicked] = useState<Record<string, ReactionKey | null>>({});
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [commentFor, setCommentFor] = useState<FeedPhoto | null>(null);
  const [comments, setComments] = useState<Record<string, CommentItem[]>>({});
  const [draft, setDraft] = useState("");
  const toast = useToast();

  function toggleReaction(photoId: string, key: ReactionKey) {
    setPicked(prev => ({ ...prev, [photoId]: prev[photoId] === key ? null : key }));
    setPickerFor(null);
  }

  function listComments(photoId: string): CommentItem[] {
    return comments[photoId] ?? [...SAMPLE_MOMEN_COMMENTS];
  }

  function submitComment() {
    if (!commentFor || !draft.trim()) return;
    const item: CommentItem = {
      id: `c-${Date.now()}`,
      author: props.me?.name ?? "Peserta",
      time: "Baru saja",
      body: draft.trim(),
    };
    setComments(prev => ({ ...prev, [commentFor.id]: [...listComments(commentFor.id), item] }));
    setDraft("");
    toast.show({ text: "Komentar ditambahkan", tone: "success" });
  }

  return (
    <>
      <div className={css.switchRow}>
        <Segmented<ViewMode>
          label="Tampilan Momen"
          value={view}
          onChange={setView}
          options={[
            { value: "timeline", label: "Timeline" },
            { value: "instan", label: "Instan" },
          ]}
        />
      </div>

      {view === "instan" ? (
        <MomenStack {...props} />
      ) : (
        <>
          <ShellActions>
            <Button size="m" icon={<Camera />} href={mainWamPath.camera()}>Foto</Button>
          </ShellActions>
          <div className={css.wrap}>
            {props.mozaik && (
              <Link href={mainWamPath.mosaic()} className={css.mozaikCard}>
                <span className={css.mozaikText}>
                  <span className={css.mozaikTitle}>Mozaik WAM 2026</span>
                  <span className={css.mozaikSub}>Disusun dari semua foto Momen untuk semua peserta</span>
                </span>
                <ChevronRight aria-hidden />
              </Link>
            )}

            {props.items.length === 0 ? (
              <EmptyState
                icon={<Images />}
                title="Belum ada momen"
                action={<Button icon={<Camera />} href={mainWamPath.camera()}>Ambil foto pertama</Button>}
              >
                Abadikan kebersamaan selama WAM 2026 di Kota Batu.
              </EmptyState>
            ) : (
              <div className={css.feed}>
                {props.items.map((photo, idx) => {
                  const chosen = picked[photo.id] ?? null;
                  const totalReacts = photo.reactions.reduce((sum, r) => sum + r.count, 0) + (chosen ? 1 : 0);
                  const photoComments = listComments(photo.id);
                  const subtitle = [props.sessionTitle ?? null, formatTime(photo.takenAt)].filter(Boolean).join(" · ");
                  return (
                    <article key={photo.id} className={css.post}>
                      <div className={css.postHead}>
                        <Avatar name={photo.owner.name} photo={photo.owner.photo} size={40} />
                        <div className={css.postMeta}>
                          <span className={css.postAuthor}>{photo.mine ? "Fotomu" : photo.owner.name}</span>
                          <span className={css.postSub}>{subtitle}</span>
                        </div>
                      </div>
                      <div className={css.photoBox}>
                        <PhotoFill photo={photo.src.besar ? { src: photo.src.besar, alt: `Foto oleh ${photo.owner.name}` } : null} tone={((idx % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6} />
                      </div>
                      <div className={css.postBody}>
                        <div className={css.actions}>
                          <button
                            type="button"
                            className={css.reactBtn}
                            aria-pressed={chosen === "suka"}
                            onClick={() => toggleReaction(photo.id, "suka")}
                          >
                            <Heart size={16} aria-hidden />
                            <span>{totalReacts}</span>
                          </button>
                          <button
                            type="button"
                            className={css.reactBtn}
                            aria-expanded={pickerFor === photo.id}
                            onClick={() => setPickerFor(pickerFor === photo.id ? null : photo.id)}
                          >
                            <ThumbsUp size={16} aria-hidden />
                            <span>{chosen ? REACTIONS.find(r => r.key === chosen)?.label : "Reaksi"}</span>
                          </button>
                          <button
                            type="button"
                            className={css.reactBtn}
                            onClick={() => setCommentFor(photo)}
                          >
                            <MessageCircle size={16} aria-hidden />
                            <span>{photoComments.length} komentar</span>
                          </button>
                        </div>
                        {pickerFor === photo.id && (
                          <div className={css.reactPicker} role="group" aria-label="Pilih reaksi">
                            {REACTIONS.map(({ key, label, Icon }) => (
                              <button
                                key={key}
                                type="button"
                                className={css.reactBtn}
                                aria-pressed={chosen === key}
                                onClick={() => toggleReaction(photo.id, key)}
                              >
                                <Icon size={16} aria-hidden />
                                <span>{label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {props.mozaik && props.items.length > 0 && (
              <Link href={mainWamPath.mosaic()} className={css.mozaikCard}>
                <span className={css.mozaikText}>
                  <span className={css.mozaikTitle}>Lihat Mozaik lengkap</span>
                  <span className={css.mozaikSub}>842 dari 1.200 kotak terisi pada data contoh</span>
                </span>
                <Grid2x2 aria-hidden />
              </Link>
            )}
          </div>

          <Sheet
            open={!!commentFor}
            onClose={() => { setCommentFor(null); setDraft(""); }}
            title="Komentar"
            subtitle={commentFor ? `Foto oleh ${commentFor.owner.name}` : undefined}
          >
            {commentFor && (
              <div>
                {listComments(commentFor.id).map(item => (
                  <div key={item.id} className={css.commentRow}>
                    <div className={css.commentMeta}>
                      <span className={css.commentAuthor}>{item.author}{item.replyTo ? ` membalas ${item.replyTo}` : ""}</span>
                      <span className={css.commentTime}>{item.time}</span>
                    </div>
                    <p className={css.commentBody}>{item.body}</p>
                  </div>
                ))}
                <div className={css.commentForm}>
                  <div style={{ flex: 1 }}>
                    <TextField
                      label="Tulis komentar"
                      value={draft}
                      onChange={e => setDraft(e.target.value)}
                      placeholder="Bagikan tanggapanmu"
                    />
                  </div>
                  <Button size="m" onClick={submitComment} disabled={!draft.trim()}>Kirim</Button>
                </div>
              </div>
            )}
          </Sheet>
        </>
      )}
    </>
  );
}
