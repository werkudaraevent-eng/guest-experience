"use client";

import { noteChange } from "@/lib/main-wam/changes";
import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import type { Move } from "@/lib/main-wam/admin/group-moves";
import type { AttendeeRow } from "@/lib/main-wam/panitia/attendance";
import type { AdhocInput, TabletSession } from "@/lib/main-wam/panitia/face-tablet";
import type { DeliveryResult } from "@/lib/main-wam/panitia/recipients";
import type { ChoiceInput } from "@/lib/main-wam/pilihan";
import type { AnnounceInput, ModerateCommentRequest, ModerateRequest, PresentInput, RundownChangeInput } from "@/lib/main-wam/panitia/schemas";
import type { MwGroup } from "@/lib/main-wam/types";
import { mainWamApi } from "@/lib/routes";

/*
 * The panitia screens talk to the server through this one object, so dev-preview can hand them a
 * stand-in (PanitiaApiContext) and the tests a mock. The real one calls the addresses in routes.ts
 * (area C's own, and area D's silentControl for Buka/Tutup Silent Meeting).
 */

export class PanitiaError extends Error {
  constructor(message: string, public status = 0, public fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = "PanitiaError";
  }
}
export const errorText = (error: unknown) => (error instanceof PanitiaError ? error.message : "Terjadi kesalahan. Coba lagi.");

/** JSON in and out. A session that ended reloads the page, so the gate sends the person to sign in and back. */
export async function panitiaRequest<T>(url: string, init: { method?: string; json?: unknown } = {}): Promise<T> {
  noteChange(init.method);
  let response: Response;
  try {
    response = await fetch(url, {
      method: init.method ?? "GET", credentials: "same-origin", cache: "no-store",
      ...(init.json !== undefined ? { body: JSON.stringify(init.json), headers: { "Content-Type": "application/json" } } : {}),
    });
  } catch {
    throw new PanitiaError("Tidak ada koneksi. Coba lagi saat sinyal kembali.");
  }
  noteChange(init.method);
  let result: { ok?: boolean; data?: T; message?: string; fieldErrors?: Record<string, string[]> };
  try { result = await response.json(); } catch { throw new PanitiaError("Server belum dapat memberikan jawaban. Coba lagi sebentar.", response.status); }
  if (response.status === 401 && typeof window !== "undefined") window.location.reload();
  if (!response.ok || !result.ok) throw new PanitiaError(result.message || "Permintaan gagal. Coba lagi.", response.status, result.fieldErrors);
  return result.data as T;
}

export type RundownChangeAnswer = { changed: number; notified: boolean; recipients: number; versions: Record<string, string> };

/** What Kirim answers: the new announcement, how many got it in the bell, and what reached the phones (null when the server did not count). */
export type AnnounceAnswer = { id: string; count: number; audience: string; delivery: DeliveryResult | null };
/** What "Kirim tes ke saya" answers: how many of the panitia's own phones got it. */
export type AnnounceTestAnswer = { sent: number; failed: number; phones: number };

/** What a change to the kelompok answers: all of them again, as saved (K09). */
export type GroupsAnswer = { groups: MwGroup[] };
export type GroupsMoveAnswer = GroupsAnswer & { moved: number; lostCoordinators: number };

export type PanitiaApi = {
  changeSession: (id: string, input: RundownChangeInput) => Promise<RundownChangeAnswer>;
  /** Area D's control: open or close a Silent Meeting by hand. */
  silent: (questionId: string, action: "buka" | "tutup") => Promise<void>;
  attendance: (sessionId: string) => Promise<{ rows: AttendeeRow[] }>;
  setPresent: (sessionId: string, input: PresentInput) => Promise<{ rows: AttendeeRow[] }>;
  /** An absen dadakan, open from now. */
  startAdhoc: (input: AdhocInput) => Promise<TabletSession>;
  /** With `choice` (21c) when the announcement asks people to pick. */
  announce: (input: AnnounceInput & { choice?: ChoiceInput }) => Promise<AnnounceAnswer>;
  announceTest: (input: { title: string; body: string }) => Promise<AnnounceTestAnswer>;
  unpin: (id: string) => Promise<void>;
  removeAnnouncement: (id: string) => Promise<void>;
  moderate: (id: string, input: ModerateRequest) => Promise<void>;
  moderateComment: (id: string, input: ModerateCommentRequest) => Promise<void>;
  /** K09 Kelompok: who leads (null: nobody), and people moving between kelompok (all or nothing). The name is fixed. */
  setGroupCoordinator: (id: string, employeeId: string | null) => Promise<GroupsAnswer>;
  moveGroupMembers: (moves: Move[]) => Promise<GroupsMoveAnswer>;
  /** The server's latest for this screen (router.refresh). */
  refresh: () => void;
  navigate: (href: string) => void;
};

export function httpApi(router: { refresh: () => void; push: (href: string) => void }): PanitiaApi {
  return {
    changeSession: (id, input) => panitiaRequest(mainWamApi.rundownSession(id), { method: "PATCH", json: input }),
    silent: async (questionId, action) => { await panitiaRequest(mainWamApi.silentControl(questionId), { method: "POST", json: { action } }); },
    attendance: sessionId => panitiaRequest(mainWamApi.attendance(sessionId)),
    setPresent: (sessionId, input) => panitiaRequest(mainWamApi.attendance(sessionId), { method: "POST", json: input }),
    startAdhoc: input => panitiaRequest(mainWamApi.attendanceAdhoc, { method: "POST", json: input }),
    announce: input => panitiaRequest(mainWamApi.announcements, { method: "POST", json: input }),
    announceTest: input => panitiaRequest(mainWamApi.announcementTest, { method: "POST", json: input }),
    unpin: async id => { await panitiaRequest(mainWamApi.announcement(id), { method: "PATCH", json: { pinnedUntil: null } }); },
    removeAnnouncement: async id => { await panitiaRequest(mainWamApi.announcement(id), { method: "DELETE" }); },
    moderate: async (id, input) => { await panitiaRequest(mainWamApi.moderatePhoto(id), { method: "POST", json: input }); },
    moderateComment: async (id, input) => { await panitiaRequest(mainWamApi.moderateComment(id), { method: "POST", json: input }); },
    setGroupCoordinator: (id, employeeId) => panitiaRequest(mainWamApi.groupPatch(id), { method: "PATCH", json: { coordinatorId: employeeId } }),
    moveGroupMembers: moves => panitiaRequest(mainWamApi.groupsMove, { method: "POST", json: { moves } }),
    refresh: () => router.refresh(),
    navigate: href => router.push(href),
  };
}

export const PanitiaApiContext = createContext<PanitiaApi | null>(null);

/** The API for this screen: the stand-in when one is given (dev-preview, tests), else the real one. */
export function usePanitiaApi(): PanitiaApi {
  const given = useContext(PanitiaApiContext);
  const router = useRouter();
  const real = useMemo(() => httpApi(router), [router]);
  return given ?? real;
}

/**
 * Local state that starts from the server's value and starts over whenever the server sends a new
 * one (after router.refresh), so an optimistic change shows at once and the server's answer wins.
 */
export function useServerState<T>(value: T): [T, Dispatch<SetStateAction<T>>] {
  const [seen, setSeen] = useState(value);
  const [state, setState] = useState(value);
  if (seen !== value) { setSeen(value); setState(value); }
  return [state, setState];
}

/** False while the phone says it is offline (shown as a banner; data already on screen stays). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return online;
}

/**
 * Runs `tick` every `ms` while the screen is visible and `paused` is false (other panitia's changes
 * show without a reload), and once when the app comes back to the front.
 */
export function useLiveRefresh(tick: () => void, ms: number, paused: boolean): void {
  useEffect(() => {
    if (paused) return;
    const run = () => { if (document.visibilityState === "visible") tick(); };
    const timer = window.setInterval(run, ms);
    const onShow = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [tick, ms, paused]);
}
