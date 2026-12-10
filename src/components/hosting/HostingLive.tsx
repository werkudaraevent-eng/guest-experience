"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { errorText, praWamRequest, PraWamApiError } from "@/components/pra-wam/api";
import type { HostingPhoto, HostingPhotoLink, VisitPhotos as Photos } from "@/lib/hosting/gallery";
import { type HostingOptions } from "@/lib/hosting/fields";
import type { RoomsAnswer } from "@/lib/hosting/rooms";
import type { HostingProfile } from "@/lib/hosting/profile";
import { parsePeople, type Draft, type Visit } from "@/lib/hosting/visit";
import { hostingApi, hostingPath, praWamApi } from "@/lib/routes";
import type { Theme } from "@/lib/hr/theme";
import { HostingApp } from "./HostingApp";
import type { HostingSync } from "./sync";
import css from "./hosting.module.css";

/*
 * The real Hosting app (/hosting, 8 Dec 2026): the phone app of the prototype, with the signed-in
 * person's own visits from the server. It shows a skeleton while the server answers (nothing is
 * kept between sign-ins, so one person's visits never show for another); a database that is not
 * set up yet says so plainly.
 */

type State = { me: HostingProfile & { manager: boolean }; visits: Visit[]; options: HostingOptions };
/** What the form made, as the server takes it (numbers as numbers, nothing blank). */
export function createBody(draft: Draft) {
  return {
    title: draft.title, date: draft.date, time: draft.time, endTime: draft.endTime, place: draft.place, pic: draft.pic, mode: draft.mode, minisite: draft.minisite,
    guests: draft.guests.filter(guest => guest.name.trim() || guest.phone.trim()).map(guest => ({ name: guest.name, phone: guest.phone, contact: guest.contact ?? "", people: parsePeople(guest.people), position: guest.position ?? "" })),
    ...(draft.carry ? { carry: { company: draft.carry.company, firstVisit: draft.carry.firstVisit, details: draft.carry.details } } : {}),
  };
}

export const hostingSync: HostingSync = {
  create: async draft => (await praWamRequest<Visit>(hostingApi.visits, { method: "POST", json: createBody(draft) })).data,
  change: async (id, patch) => (await praWamRequest<Visit>(hostingApi.visit(id), { method: "PATCH", json: patch })).data,
  saveOptions: async options => (await praWamRequest<HostingOptions>(hostingApi.settings, { method: "PUT", json: options })).data,
  rooms: async slot => (await praWamRequest<RoomsAnswer>(hostingApi.rooms(slot && { date: slot.date, time: slot.time, end: slot.endTime }))).data,
  uploadPhoto: async (visitId, blob) => {
    const body = new FormData();
    body.append("file", blob, "foto.jpg");
    const { data } = await praWamRequest<{ src: string; soft: boolean }>(hostingApi.photo(visitId), { method: "POST", body });
    return { src: data.src, soft: data.soft };
  },
  discardPhotos: async (visitId, srcs) => {
    try { await praWamRequest<unknown>(hostingApi.photo(visitId), { method: "DELETE", json: { srcs } }); } catch { /* a left-over file only costs space */ }
  },
  photos: {
    load: async visitId => (await praWamRequest<Photos & { ready: boolean }>(hostingApi.gallery(visitId))).data,
    makeLink: async visitId => (await praWamRequest<HostingPhotoLink>(hostingApi.gallery(visitId), { method: "POST" })).data,
    changeLink: async (visitId, patch) => (await praWamRequest<HostingPhotoLink>(hostingApi.gallery(visitId), { method: "PATCH", json: patch })).data,
    setTv: async (visitId, photoId, onTv) => (await praWamRequest<HostingPhoto>(hostingApi.galleryPhoto(visitId, photoId), { method: "PATCH", json: { onTv } })).data,
    remove: async (visitId, photoId) => { await praWamRequest<unknown>(hostingApi.galleryPhoto(visitId, photoId), { method: "DELETE" }); },
    download: (visitId, photoId) => hostingApi.galleryPhoto(visitId, photoId),
  },
  signOut: async () => {
    try { await praWamRequest<unknown>(praWamApi.logout, { method: "POST" }); } finally { window.location.assign(hostingPath.login()); }
  },
};

export function HostingLive({ today, theme }: { today: string; theme?: Theme }) {
  const [state, setState] = useState<State | null>(null);
  const [problem, setProblem] = useState<{ text: string; waiting: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    praWamRequest<State>(hostingApi.state).then(
      result => { if (alive) { setState(result.data); setProblem(null); } },
      error => { if (alive) setProblem({ text: errorText(error), waiting: error instanceof PraWamApiError && error.status === 503 }); },
    );
    return () => { alive = false; };
  }, [attempt]);

  if (!state) return <div className={`${css.theme} ${css.liveShell}`}>
    {problem
      ? <main className={css.liveMessage}>
        <h1>{problem.waiting ? "Hosting belum dibuka" : "Belum bisa memuat"}</h1>
        <p>{problem.waiting ? "Aplikasinya sedang disiapkan. Coba lagi nanti, atau tanyakan ke HR kapan mulai bisa dipakai." : problem.text}</p>
        {problem.waiting && <small>{problem.text}</small>}
        <button type="button" onClick={() => { setProblem(null); setAttempt(count => count + 1); }}><RefreshCw size={18} aria-hidden />Coba lagi</button>
      </main>
      : <main className={css.liveSkeleton} aria-busy="true" aria-label="Memuat">
        <span /><span /><span />
      </main>}
  </div>;
  return <HostingApp me={state.me.name} profile={state.me} today={today} initialVisits={state.visits} initialPosition={state.me.position} initialOptions={state.options} manager={state.me.manager} sync={hostingSync} theme={theme} />;
}
