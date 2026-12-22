"use client";

import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Images, MessageCircle, Plus, SmilePlus } from "lucide-react";
import { useKnown, useT } from "@/components/main-wam/i18n";
import { ShellActions } from "@/components/main-wam/shell";
import { Button, EmptyState, IconButton, PhotoFill, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { myReaction, withReaction, type ReactionCount } from "@/lib/main-wam/momen/reactions";
import { sampleReactors } from "@/lib/main-wam/momen/sample";
import type { FeedPhoto } from "@/lib/main-wam/momen/types";
import { SAMPLE_MOMEN_COMMENTS } from "@/lib/main-wam/sample-v2";
import { localizeMainWamHref } from "@/lib/main-wam/takeover";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { CommentsSheet } from "./CommentsSheet";
import type { MomenStackProps } from "./MomenStack";
import { QuickReactions, ReactionSummary, ReactorsSheet } from "./Reactions";
import css from "./momen-timeline.module.css";

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(":", ".");
  } catch {
    return "";
  }
}

/**
 * Momen (Timeline bawaan, tanpa sakelar tab di atas).
 * Bar atas: ikon Galeri (Fotoku, Ditandai, Fotografer; Mozaik dibuka dari Galeri) di kiri tombol Posting.
 * Kartu foto tampil tanpa header seperti Instagram: nama, status/caption, dan waktu di bawah foto,
 * ringkasan reaksi di pojok kiri bawah foto, dan pilihan 8 emoji serta komentar sama dengan Instan.
 * Pemicu Instan di tepi kanan layar membuka halaman detail `/wam2026/momen/instan` tanpa bar bawah.
 */
export function MomenFeed(props: MomenStackProps & { instanHref?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();
  const known = useKnown();
  const toast = useToast();

  const [given, setGiven] = useState<Record<string, ReactionCount[]>>({});
  const reactionRuns = useRef(new Map<string, number>());
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [reactorsFor, setReactorsFor] = useState<FeedPhoto | null>(null);
  const [commentFor, setCommentFor] = useState<FeedPhoto | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const swipeStartX = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const targetInstanHref = props.instanHref ?? localizeMainWamHref(mainWamPath.instan({ sesi: props.session ?? undefined }), pathname);
  const reactionsOf = useCallback((photo: FeedPhoto) => given[photo.id] ?? photo.reactions, [given]);
  const commentCountOf = useCallback((photo: FeedPhoto) => commentCounts[photo.id] ?? photo.commentCount ?? (props.demo ? SAMPLE_MOMEN_COMMENTS.length : 0), [commentCounts, props.demo]);

  async function react(photo: FeedPhoto, emoji: string) {
    if (photo.mine) return;
    const before = reactionsOf(photo);
    const want = myReaction(before) === emoji ? null : emoji;
    const run = (reactionRuns.current.get(photo.id) ?? 0) + 1;
    reactionRuns.current.set(photo.id, run);
    setGiven(map => ({ ...map, [photo.id]: withReaction(before, want) }));
    setPickerFor(null);
    if (props.demo) return;
    try {
      const { data } = await praWamRequest<{ reactions: ReactionCount[] }>(
        mainWamApi.photoReaction(photo.id),
        want ? { method: "PUT", json: { emoji: want } } : { method: "DELETE" },
      );
      if (reactionRuns.current.get(photo.id) === run) {
        setGiven(map => ({ ...map, [photo.id]: data.reactions }));
      }
    } catch (error) {
      if (reactionRuns.current.get(photo.id) === run) {
        setGiven(map => ({ ...map, [photo.id]: before }));
      }
      toast.show({ text: known(errorText(error)), tone: "error" });
    }
  }

  function openInstan() {
    router.push(targetInstanHref);
  }

  function onPeekPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    swipeStartX.current = event.clientX;
    didSwipe.current = false;
  }

  function onPeekPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const startX = swipeStartX.current;
    swipeStartX.current = null;
    if (startX !== null && event.clientX - startX < -24) {
      didSwipe.current = true;
      openInstan();
    }
  }

  function onPeekClick() {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    openInstan();
  }

  const peekPhoto = props.items.find(item => !item.seen) ?? props.items[0] ?? null;

  return (
    <>
      <ShellActions>
        <IconButton variant="tonal" icon={<Images />} label={t("screen.gallery")} href={mainWamPath.gallery()} />
        <Button size="m" icon={<Plus />} href={mainWamPath.camera()}>{t("momen.photoShort")}</Button>
      </ShellActions>

      <div className={css.wrap}>
        {props.items.length === 0 ? (
          <EmptyState
            icon={<Images />}
            title="Belum ada momen"
            action={<Button icon={<Plus />} href={mainWamPath.camera()}>Buat posting pertama</Button>}
          >
            Bagikan foto atau cerita selama WAM 2026 di Kota Batu.
          </EmptyState>
        ) : (
          <div className={css.feed}>
            {props.items.map((photo, idx) => {
              const photoReactions = reactionsOf(photo);
              const chosen = myReaction(photoReactions);
              const count = commentCountOf(photo);
              const subtitle = [props.sessionTitle ?? null, formatTime(photo.takenAt)].filter(Boolean).join(" · ");
              return (
                <article key={photo.id} className={css.post}>
                  <div className={css.photoBox}>
                    <PhotoFill
                      photo={photo.src.besar ? { src: photo.src.besar, alt: photo.caption || `Posting oleh ${photo.owner.name}` } : null}
                      tone={((idx % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6}
                    />
                    <ReactionSummary
                      reactions={photoReactions}
                      preview={photo.reactors}
                      me={props.me}
                      mine={!!chosen}
                      own={photo.mine}
                      onOpen={() => setReactorsFor(photo)}
                    />
                  </div>
                  <div className={css.postBody}>
                    <div className={css.actions}>
                      {!photo.mine && (
                        <button
                          type="button"
                          className={css.reactBtn}
                          aria-label={chosen ? `Ubah reaksi, pilihanmu ${chosen}` : "Tambah reaksi"}
                          aria-expanded={pickerFor === photo.id}
                          aria-pressed={!!chosen}
                          onClick={() => setPickerFor(pickerFor === photo.id ? null : photo.id)}
                        >
                          {chosen ? <span className={css.chosenEmoji} aria-hidden>{chosen}</span> : <SmilePlus size={20} aria-hidden />}
                        </button>
                      )}
                      <button
                        type="button"
                        className={css.reactBtn}
                        aria-label={`${count} komentar`}
                        onClick={() => setCommentFor(photo)}
                      >
                        <MessageCircle size={20} aria-hidden />
                        <span>{count}</span>
                      </button>
                    </div>
                    {pickerFor === photo.id && !photo.mine && (
                      <div className={css.reactPicker}>
                        <QuickReactions chosen={chosen} onPick={emoji => void react(photo, emoji)} />
                      </div>
                    )}
                    <div className={css.igMeta}>
                      <p className={css.igCaption}>
                        <span className={css.postAuthor}>{photo.mine ? "Fotomu" : photo.owner.name}</span>
                        {photo.caption && <> <span className={css.postCaption}>{photo.caption}</span></>}
                      </p>
                      {subtitle && <span className={css.postSub}>{subtitle}</span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        className={css.instanPeek}
        aria-label="Buka Momen Instan"
        onClick={onPeekClick}
        onPointerDown={onPeekPointerDown}
        onPointerUp={onPeekPointerUp}
        onPointerCancel={() => { swipeStartX.current = null; }}
      >
        <span className={css.instanPeekCard}>
          <PhotoFill photo={peekPhoto?.src.besar ? { src: peekPhoto.src.besar, alt: "" } : null} tone={2} />
          <span className={css.instanPeekCue} aria-hidden>
            <ChevronLeft size={16} />
          </span>
        </span>
      </button>

      <ReactorsSheet
        open={!!reactorsFor}
        onClose={() => setReactorsFor(null)}
        photoId={reactorsFor?.id ?? null}
        demo={props.demo && reactorsFor ? sampleReactors(reactionsOf(reactorsFor)) : undefined}
        onRemove={async emoji => {
          if (reactorsFor && !reactorsFor.mine && myReaction(reactionsOf(reactorsFor)) === emoji) {
            await react(reactorsFor, emoji);
          }
        }}
      />

      <CommentsSheet
        open={!!commentFor}
        onClose={() => setCommentFor(null)}
        photo={commentFor}
        me={props.me}
        demo={!!props.demo}
        onCountChange={(photoId, count) => setCommentCounts(prev => ({ ...prev, [photoId]: count }))}
      />
    </>
  );
}
