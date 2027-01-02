"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Camera, Ellipsis, EyeOff, Images, Plus, Send, SmilePlus, UserRound } from "lucide-react";
import { useKnown, useT } from "@/components/main-wam/i18n";
import { ShellActions } from "@/components/main-wam/shell";
import { PhotographerNewsLine } from "@/components/main-wam/fotografer/PhotographerNewsLine";
import { Avatar, Button, EmptyState, IconButton, PhotoFill, Sheet, useToast } from "@/components/main-wam/ui";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import { myReaction, reactionTotal, withReaction, type ReactionCount } from "@/lib/main-wam/momen/reactions";
import { sampleReactors } from "@/lib/main-wam/momen/sample";
import { noteChange } from "@/lib/main-wam/changes";
import type { PhotographerNews } from "@/lib/main-wam/fotografer/types";
import { withFirstPage, type TimelinePage } from "@/lib/main-wam/momen/timeline";
import type { FeedAnswer, FeedPhoto, InstanPeek, PhotoComment } from "@/lib/main-wam/momen/types";
import { SAMPLE_MOMEN_COMMENTS } from "@/lib/main-wam/sample-v2";
import { localizeMainWamHref } from "@/lib/main-wam/takeover";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { CommentsSheet } from "./CommentsSheet";
import { DeletePhotoDialog, PhotoOptionsSheet, refusedForGood, ReportSheet } from "./MomenSheets";
import type { MomenStackProps } from "./MomenStack";
import { ReactionCluster, ReactionPickerSheet, ReactorsSheet } from "./Reactions";
import { saveOf } from "./saveFile";
import { openSeenQueue, seenHere, TIMELINE_SEEN_KEY } from "./seenSender";
import { timelineSent } from "./timelineSent";
import { momenQueue } from "./upload/sender";
import { useHoldPost, useWriteAbove } from "./useKeepPost";
import css from "./momen-timeline.module.css";

/** The longest comment the server takes (commentBodySchema). */
const COMMENT_MAX = 500;
/** How many reaction emoji the summary row shows, and how many names. */
const TOP_EMOJIS = 3;
const NAMES_SHOWN = 2;
/** Thumbnails in the Instan corner stack. */
const STACK_THUMBS = 3;

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(":", ".");
  } catch {
    return "";
  }
}

/**
 * The text of the summary row: "Sari, Laras, dan 22 lainnya", "Sari dan 3 lainnya", "Sari dan Laras", or "24 reaksi"
 * when no name is known yet. `names` come first as given (the viewer's "Kamu" first when they reacted).
 */
export function reactorsLine(names: readonly string[], total: number, words: { and: string; others: (n: number) => string; count: (n: number) => string }): string {
  const shown = names.slice(0, NAMES_SHOWN);
  if (!shown.length || total <= 0) return words.count(total);
  const rest = total - shown.length;
  if (rest <= 0) return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} ${words.and} ${shown[shown.length - 1]}`;
  return shown.length === 1 ? `${shown[0]} ${words.and} ${words.others(rest)}` : `${shown.join(", ")}, ${words.and} ${words.others(rest)}`;
}

/**
 * Momen Timeline (FigCraft t01–t03 and n01, locked 23 Dec 2026; revised 24 Dec). One card per post: the photo with, at
 * its top left, the avatar, the name and "JJ.MM di Tempat · KELOMPOK" straight on the photo, and at its bottom the reactions
 * and the tagged count; under it the name in bold running into the status, "Lihat semua N komentar" when there are more than the ones shown, and "Tulis komentar"
 * that opens a typing bar in place of the tab bar. No like or comment icon row.
 * "…" at the top right of the photo: Simpan foto, and Laporkan foto (M04) or, on one's own post, Hapus foto. A reported post
 * makes way for one line with "Tampilkan lagi"; the server leaves it out at the next visit.
 * Instan (photos of its own, never in this list) opens from a small stack at the bottom right: the photos of others not seen
 * yet with a red count, else a camera (a photo already seen never comes back there). A post counts as seen once half of it was on the screen.
 * The list stays current in place: the server's newer answer for this screen (KeepScreen) goes over it, and a post this phone
 * sent is read as soon as the server has it. Back from the camera the screen stands at its top, where that post is.
 */
export function MomenFeed(props: MomenStackProps & { instanHref?: string; /** The corner that opens Instan; null (before its migration): no corner. */ peek?: InstanPeek | null; /** New photos of the event's photographers, said above the posts with a way to their tab in Galeri. */ news?: PhotographerNews | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();
  const known = useKnown();
  const toast = useToast();

  const [page, setPage] = useState<TimelinePage>({ items: props.items, next: props.next });
  const { items, next } = page;
  const setItems = useCallback((change: (list: FeedPhoto[]) => FeedPhoto[]) => setPage(now => ({ ...now, items: change(now.items) })), []);
  /** Posts taken back with Batalkan: an answer read just before that does not bring them back. */
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  // The page's answer may have been read before the post was saved and still arrive after the list that has it: the one read last stands.
  const [answer, setAnswer] = useState(props.items);
  const [readAt, setReadAt] = useState(() => Date.parse(props.nowIso));
  if (answer !== props.items) {
    const at = Date.parse(props.nowIso);
    setAnswer(props.items);
    if (at >= readAt) {
      setReadAt(at);
      setPage(withFirstPage(page, { items: props.items, next: props.next }));
    }
  }
  // Such a page is also what the frame keeps for the next visit (KeepScreen): that visit asks the server again.
  const stale = Date.parse(props.nowIso) < readAt;
  useEffect(() => { if (stale) noteChange("POST"); }, [stale, props.items]);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const [given, setGiven] = useState<Record<string, ReactionCount[]>>({});
  const reactionRuns = useRef(new Map<string, number>());
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [moreFor, setMoreFor] = useState<FeedPhoto | null>(null);
  const [reactorsFor, setReactorsFor] = useState<FeedPhoto | null>(null);
  const [taggedFor, setTaggedFor] = useState<FeedPhoto | null>(null);
  const [commentFor, setCommentFor] = useState<FeedPhoto | null>(null);
  const [writeFor, setWriteFor] = useState<FeedPhoto | null>(null);
  /** The post whose "…" was tapped; it stays while its sheet closes, so the sheet keeps its title. */
  const [optionsFor, setOptionsFor] = useState<FeedPhoto | null>(null);
  const [optionsSheet, setOptionsSheet] = useState<"pilihan" | "lapor" | "hapus" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [hiddenForMe, setHiddenForMe] = useState<ReadonlySet<string>>(() => new Set());
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const popupRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const barRef = useRef<HTMLFormElement | null>(null);
  const writeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const swipeStartX = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const targetInstanHref = props.instanHref ?? localizeMainWamHref(mainWamPath.instan(), pathname);
  const reactionsOf = useCallback((photo: FeedPhoto) => given[photo.id] ?? photo.reactions, [given]);
  const commentCountOf = useCallback((photo: FeedPhoto) => commentCounts[photo.id] ?? photo.commentCount ?? (props.demo ? SAMPLE_MOMEN_COMMENTS.length : 0), [commentCounts, props.demo]);
  const onCountChange = useCallback((photoId: string, count: number) => setCommentCounts(prev => ({ ...prev, [photoId]: count })), []);

  /* Seen: Beranda's "N foto baru" counts the posts this person has not scrolled past here yet. */
  const isDemo = !!props.demo;
  const seenQueue = useRef<ReturnType<typeof openSeenQueue> | null>(null);
  useEffect(() => {
    if (isDemo) return;
    const opened = openSeenQueue(TIMELINE_SEEN_KEY);
    seenQueue.current = opened;
    void opened.queue.flush();
    return () => { opened.close(); seenQueue.current = null; };
  }, [isDemo]);
  useEffect(() => {
    const feed = feedRef.current;
    if (isDemo || !feed || typeof IntersectionObserver === "undefined") return;
    const fresh = new Set(items.filter(item => !item.seen).map(item => item.id));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.photo;
        if (!entry.isIntersecting || !id) continue;
        seenQueue.current?.queue.add(id);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    feed.querySelectorAll<HTMLElement>("[data-photo]").forEach(node => { if (fresh.has(node.dataset.photo ?? "")) observer.observe(node); });
    return () => observer.disconnect();
  }, [items, isDemo]);

  async function loadMore() {
    if (!next || loading) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const { data } = await praWamRequest<FeedAnswer>(mainWamApi.photos({ sesi: props.session ?? undefined, sebelum: next }));
      setPage(now => (now.next === next ? { items: [...now.items, ...data.items.filter(item => !now.items.some(other => other.id === item.id))], next: data.next } : now));
    } catch { setLoadFailed(true); } finally { setLoading(false); }
  }

  /* A post this phone sent: read the first page again once the server has it (one read at a time; one more when another came meanwhile). */
  const reading = useRef<"tidak" | "ya" | "lagi">("tidak");
  const session = props.session;
  const readFirst = useCallback(async () => {
    if (reading.current !== "tidak") { reading.current = "lagi"; return; }
    do {
      reading.current = "ya";
      try {
        const { data } = await praWamRequest<FeedAnswer>(mainWamApi.photos({ sesi: session ?? undefined }));
        setPage(now => withFirstPage(now, { items: data.items, next: data.next }));
        const at = Date.parse(data.readAt ?? "");
        if (Number.isFinite(at)) setReadAt(before => Math.max(before, at));
      } catch { /* the post is sent; it shows at the next visit */ }
    } while ((reading.current as string) === "lagi");
    reading.current = "tidak";
  }, [session]);
  useEffect(() => {
    if (isDemo) return;
    timelineSent.opened(session === null);
    const queue = momenQueue();
    const offSent = queue.onEvent(event => { if (event.type === "sent" && !event.item.instan) void readFirst(); });
    const offCancelled = timelineSent.onCancelled(clientIds => clientIds.forEach(async clientId => {
      const id = await queue.sentId(clientId, 0);
      if (id) setGone(ids => new Set(ids).add(id));
    }));
    return () => { offSent(); offCancelled(); };
  }, [isDemo, session, readFirst]);
  // Just back from the camera: the top, where the new post is; one already sent before this screen was up is read now.
  useEffect(() => {
    const sent = timelineSent.get();
    if (isDemo || !sent.length) return;
    timelineSent.clear();
    window.scrollTo({ top: 0, behavior: "instant" });
    void Promise.all(sent.map(clientId => momenQueue().sentId(clientId, 0))).then(ids => { if (ids.some(Boolean)) void readFirst(); });
  }, [isDemo, readFirst]);

  // The reaction pop-up closes on a tap outside it or Escape (focus goes back to the emoji button).
  useEffect(() => {
    if (!pickerFor) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (popupRef.current?.contains(target) || triggerRef.current?.contains(target))) return;
      setPickerFor(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPickerFor(null);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [pickerFor]);

  // Marks of Instan that reached the server after this screen was asked for: its corner is read again.
  useEffect(() => (isDemo ? undefined : seenHere.onSaved(() => router.refresh())), [isDemo, router]);

  // The typing bar takes the focus when it opens, and closes the same way as the pop-up. The page stays at the post it writes to.
  const writeId = writeFor?.id ?? null;
  useEffect(() => {
    if (writeId) inputRef.current?.focus({ preventScroll: true });
  }, [writeId]);
  useWriteAbove({ active: writeId, barRef, rowRef: writeTriggerRef, roomRef: wrapRef, items });
  useHoldPost({ active: commentFor?.id ?? null, feedRef, items });
  useEffect(() => {
    if (!writeFor) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (barRef.current?.contains(target) || writeTriggerRef.current?.contains(target))) return;
      setWriteFor(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setWriteFor(null);
      writeTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [writeFor]);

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

  function openOptions(photo: FeedPhoto) {
    setPickerFor(null);
    setOptionsFor(photo);
    setOptionsSheet("pilihan");
  }

  /** A failure is shown in the sheet itself (ReportSheet), which stays open. */
  async function report(input: { reason: string; note: string }) {
    const photo = optionsFor;
    if (!photo) return;
    if (!props.demo) await praWamRequest(mainWamApi.photoReport(photo.id), { method: "POST", json: input });
    setHiddenForMe(set => new Set(set).add(photo.id));
    setOptionsSheet(null);
    toast.show({ text: t("momen.reportSent"), tone: "success" });
  }

  async function showAgain(photo: FeedPhoto) {
    try {
      if (!props.demo) await praWamRequest(mainWamApi.photoReport(photo.id), { method: "DELETE" });
      setHiddenForMe(set => { const copy = new Set(set); copy.delete(photo.id); return copy; });
    } catch (error) { toast.show({ text: known(errorText(error)), tone: "error" }); }
  }

  async function removeMine() {
    const photo = optionsFor;
    if (!photo || deleting) return;
    setDeleting(true);
    try {
      if (!props.demo) await praWamRequest(mainWamApi.photo(photo.id), { method: "DELETE" });
      setItems(list => list.filter(item => item.id !== photo.id));
      setOptionsSheet(null);
      toast.show({ text: t("momen.photoDeleted"), tone: "success" });
    } catch (error) {
      // 409: the photo stays (nominated for Awarding); trying again would not change it.
      if (refusedForGood(error)) setOptionsSheet(null);
      toast.show({ text: known(errorText(error)), tone: "error" });
    } finally { setDeleting(false); }
  }

  function openWrite(photo: FeedPhoto, trigger: HTMLButtonElement) {
    writeTriggerRef.current = trigger;
    setPickerFor(null);
    if (writeFor?.id !== photo.id) setDraft("");
    setWriteFor(photo);
  }

  async function sendComment(event: FormEvent) {
    event.preventDefault();
    const photo = writeFor;
    const text = draft.trim();
    if (!photo || !text || sending) return;
    if (props.demo) {
      onCountChange(photo.id, commentCountOf(photo) + 1);
      setDraft("");
      setWriteFor(null);
      toast.show({ text: t("momen.tl.sent"), tone: "success" });
      return;
    }
    setSending(true);
    try {
      const { data } = await praWamRequest<{ comment: PhotoComment; count: number }>(
        mainWamApi.photoComments(photo.id),
        { method: "POST", json: { body: text } },
      );
      onCountChange(photo.id, data.count);
      setDraft("");
      setWriteFor(null);
      toast.show({ text: t("momen.tl.sent"), tone: "success" });
    } catch (error) {
      toast.show({ text: known(errorText(error)), tone: "error" });
    } finally {
      setSending(false);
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

  // The corner without what this phone has just seen, when the server's answer does not know it yet.
  const peek = props.peek ? { unseen: Math.max(0, props.peek.unseen - props.peek.ids.filter(seenHere.has).length), thumbs: props.peek.thumbs.filter(photo => !seenHere.has(photo.id)) } : null;
  const shown = gone.size ? items.filter(photo => !gone.has(photo.id)) : items;

  return (
    <>
      <ShellActions>
        <IconButton variant="tonal" icon={<Images />} label={t("screen.gallery")} href={mainWamPath.gallery()} />
        <Button size="m" icon={<Plus />} href={mainWamPath.camera()}>{t("momen.photoShort")}</Button>
      </ShellActions>

      <div className={css.wrap} ref={wrapRef}>
        <PhotographerNewsLine news={props.news ?? null} />
        {shown.length === 0 ? (
          <EmptyState
            icon={<Images />}
            title="Belum ada momen"
            action={<Button icon={<Plus />} href={mainWamPath.camera()}>Buat posting pertama</Button>}
          >
            Bagikan foto atau cerita selama WAM 2026 di Kota Batu.
          </EmptyState>
        ) : (
          <div className={css.feed} ref={feedRef}>
            {shown.map((photo, idx) => {
              const photoReactions = reactionsOf(photo);
              const chosen = myReaction(photoReactions);
              const total = reactionTotal(photoReactions);
              const count = commentCountOf(photo);
              const name = photo.owner.name;
              const time = formatTime(photo.takenAt) || null;
              const place = photo.place || props.sessionTitle || null;
              // Under the status (revisi 2, owner 23 Des): "10.04 di Stasiun Tugu · HAIKU"; without a place "10.04 · HAIKU".
              const when = [time, place].filter(Boolean).join(place && time ? ` ${t("momen.tl.at")} ` : "");
              const subtitle = [when || null, photo.owner.group ?? null].filter(Boolean).join(" · ");
              const topEmojis = photoReactions.slice(0, TOP_EMOJIS).map(entry => entry.emoji);
              const pickerOpen = pickerFor === photo.id && !photo.mine;
              const tagged = photo.tagged ?? [];
              const latest = photo.latestComments ?? [];
              if (hiddenForMe.has(photo.id)) {
                return (
                  <article key={photo.id} className={css.hiddenPost} aria-label={t("momen.stack.hiddenForYou")}>
                    <EyeOff size={20} aria-hidden />
                    <span className={css.hiddenText}>{t("momen.stack.hiddenForYou")}</span>
                    <Button variant="text" size="m" onClick={() => void showAgain(photo)}>{t("momen.stack.showAgain")}</Button>
                  </article>
                );
              }
              return (
                <article key={photo.id} data-photo={photo.id} className={css.post} aria-label={`${name}${subtitle ? `, ${subtitle}` : ""}`}>
                  {/* Layout B "Foto dulu": the photo first, the reactions at its bottom left, the tagged people at its bottom right. */}
                  <div className={css.photoBox}>
                    <PhotoFill
                      photo={photo.src.besar ? { src: photo.src.besar, alt: photo.caption || `Posting oleh ${photo.owner.name}` } : null}
                      tone={((idx % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6}
                    />
                    {/* In the photo, top left (owner, 24 Des): avatar and name, and under the name the time, place and kelompok. */}
                    <header className={css.photoHead}>
                      <Avatar name={photo.owner.name} photo={photo.owner.photo} size={32} />
                      <div className={css.photoHeadText}>
                        <span className={css.photoHeadName}>{name}</span>
                        {subtitle && <span className={css.photoHeadSub}>{subtitle}</span>}
                      </div>
                    </header>
                    <IconButton className={css.options} variant="onmedia" icon={<Ellipsis />} label={t("momen.photoOptions")} aria-haspopup="dialog" onClick={() => openOptions(photo)} />
                    {pickerOpen && (
                      <div className={css.reactPopup} ref={popupRef}>
                        <ReactionCluster
                          layout="row"
                          chosen={chosen}
                          onPick={emoji => void react(photo, emoji)}
                          onMore={() => { setPickerFor(null); setMoreFor(photo); }}
                        />
                      </div>
                    )}
                    {total > 0 ? (
                      <div className={css.reactPill}>
                        <button
                          type="button"
                          className={css.reactIcons}
                          aria-label={photo.mine ? t("momen.react.openMine", { n: total }) : chosen ? t("momen.tl.reactChange", { emoji: chosen }) : t("momen.tl.react")}
                          aria-haspopup={photo.mine ? "dialog" : undefined}
                          aria-expanded={photo.mine ? undefined : pickerOpen}
                          onClick={event => {
                            if (photo.mine) { setReactorsFor(photo); return; }
                            triggerRef.current = event.currentTarget;
                            setPickerFor(pickerOpen ? null : photo.id);
                          }}
                        >
                          {topEmojis.map(emoji => <span key={emoji} className={css.reactIcon} aria-hidden>{emoji}</span>)}
                        </button>
                        <button type="button" className={css.reactCount} aria-haspopup="dialog" aria-label={t("momen.tl.whoReacted", { n: total })} onClick={() => setReactorsFor(photo)}>
                          {total}
                        </button>
                      </div>
                    ) : !photo.mine && (
                      <button
                        type="button"
                        className={`${css.reactPill} ${css.reactEmpty}`}
                        aria-expanded={pickerOpen}
                        onClick={event => {
                          triggerRef.current = event.currentTarget;
                          setPickerFor(pickerOpen ? null : photo.id);
                        }}
                      >
                        <SmilePlus size={18} aria-hidden />
                        <span>{t("momen.tl.react")}</span>
                      </button>
                    )}
                    {tagged.length > 0 && (
                      <button type="button" className={css.tagPill} aria-haspopup="dialog" aria-label={t("momen.tl.taggedOpen", { n: tagged.length })} onClick={() => setTaggedFor(photo)}>
                        <UserRound size={16} aria-hidden />
                        <span>{tagged.length}</span>
                      </button>
                    )}
                  </div>

                  <div className={css.postBody}>
                    {/* Under the photo only the name in bold running straight into the status (owner, 24 Des): no avatar, no time or place. */}
                    <p className={css.postCaption}><span className={css.postAuthor}>{name}</span>{photo.caption ? <> {photo.caption}</> : null}</p>

                    {/* Comments sit indented behind a thin rule so they read as replies to the status (owner, 24 Des). */}
                    <div className={css.thread}>
                      {/* Only when there are comments beyond the ones already shown below (owner, 25 Dec). */}
                      {count > latest.length && (
                        <button type="button" className={css.allComments} aria-haspopup="dialog" onClick={() => setCommentFor(photo)}>
                          {count === 1 ? t("momen.tl.oneComment") : t("momen.tl.allComments", { n: count })}
                        </button>
                      )}

                      {latest.length > 0 && (
                        <ul className={css.latestComments} aria-label={t("momen.tl.latest")}>
                          {latest.map((entry, index) => (
                            <li key={`${index}-${entry.name}`}>
                              {/* Opens the comment list too: with every comment already shown there is no other way in, and reporting happens there. */}
                              <button type="button" className={css.latestComment} aria-haspopup="dialog" onClick={() => setCommentFor(photo)}>
                                <span className={css.latestName}>{entry.name}</span> {entry.body}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <button
                        type="button"
                        className={css.writeRow}
                        aria-expanded={writeFor?.id === photo.id}
                        onClick={event => openWrite(photo, event.currentTarget)}
                      >
                        <Avatar name={props.me?.name ?? "Kamu"} photo={props.me?.photo ?? null} size={32} />
                        <span>{t("momen.tl.write")}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {next && (
              <div className={css.more}>
                {loadFailed && <p role="alert">{t("momen.stack.loadFailed")}</p>}
                <Button variant="text" loading={loading} loadingLabel={t("momen.loadingShort")} onClick={() => void loadMore()}>{loadFailed ? t("shell.retry") : t("momen.gal.loadMore")}</Button>
              </div>
            )}
          </div>
        )}
      </div>

      {peek && !writeFor && (
        <button
          type="button"
          className={css.instanStack}
          aria-label={peek.unseen > 0 ? t("momen.tl.instanNew", { n: peek.unseen }) : t("momen.tl.instan")}
          onClick={onPeekClick}
          onPointerDown={onPeekPointerDown}
          onPointerUp={onPeekPointerUp}
          onPointerCancel={() => { swipeStartX.current = null; }}
        >
          {peek.thumbs.length === 0 && <span className={css.instanThumb} data-pos={0} data-empty=""><Camera size={24} aria-hidden /></span>}
          {peek.thumbs.slice(0, STACK_THUMBS).reverse().map((photo, index, list) => (
            <span key={photo.id} className={css.instanThumb} data-pos={list.length - 1 - index}>
              <PhotoFill photo={(photo.src.kecil ?? photo.src.besar) ? { src: (photo.src.kecil ?? photo.src.besar) as string, alt: "" } : null} tone={((index % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6} />
            </span>
          ))}
          {peek.unseen > 0 && <span className={css.instanBadge} aria-hidden>{peek.unseen > 99 ? "99+" : peek.unseen}</span>}
          <span className={css.instanLabel} aria-hidden>{t("momen.instan.title")}</span>
        </button>
      )}

      {writeFor && (
        <form
          ref={barRef}
          className={css.writeBar}
          aria-label={t("momen.tl.writeFor", { name: writeFor.mine ? "Kamu" : writeFor.owner.name })}
          onSubmit={event => void sendComment(event)}
        >
          <input
            className={css.writeInput}
            type="text"
            value={draft}
            maxLength={COMMENT_MAX}
            ref={inputRef}
            enterKeyHint="send"
            disabled={sending}
            aria-label={t("momen.tl.write")}
            placeholder={writeFor.mine ? t("momen.tl.write") : t("momen.tl.writeFor", { name: writeFor.owner.name })}
            onChange={event => setDraft(event.target.value)}
          />
          <button type="submit" className={css.writeSend} aria-label={t("momen.tl.send")} disabled={!draft.trim() || sending}>
            <Send size={20} aria-hidden />
          </button>
        </form>
      )}

      <ReactionPickerSheet
        open={!!moreFor}
        onClose={() => setMoreFor(null)}
        chosen={moreFor ? myReaction(reactionsOf(moreFor)) : null}
        onPick={emoji => { if (moreFor) void react(moreFor, emoji); }}
      />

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

      <Sheet open={!!taggedFor} onClose={() => setTaggedFor(null)} title={t("momen.tl.taggedTitle")}>
        <ul className={css.taggedList}>
          {(taggedFor?.tagged ?? []).map(person => (
            <li key={person.id} className={css.taggedRow}>
              <Avatar name={person.name} photo={person.photo} size={40} />
              <span className={css.taggedName}>{person.name}</span>
            </li>
          ))}
        </ul>
      </Sheet>

      <CommentsSheet
        open={!!commentFor}
        onClose={() => setCommentFor(null)}
        photo={commentFor}
        me={props.me}
        demo={!!props.demo}
        onCountChange={onCountChange}
      />

      {optionsFor && (
        <PhotoOptionsSheet
          open={optionsSheet === "pilihan"}
          onClose={() => setOptionsSheet(null)}
          owner={optionsFor.owner.name}
          mine={optionsFor.mine}
          save={saveOf(optionsFor)}
          onReport={() => setOptionsSheet("lapor")}
          onDelete={() => setOptionsSheet("hapus")}
        />
      )}
      <ReportSheet open={optionsSheet === "lapor"} onClose={() => setOptionsSheet(null)} onSubmit={report} />
      <DeletePhotoDialog open={optionsSheet === "hapus"} busy={deleting} mozaik={props.mozaik} onCancel={() => setOptionsSheet(null)} onConfirm={() => void removeMine()} />
    </>
  );
}
