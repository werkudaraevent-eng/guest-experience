/**
 * Every address in the app is built here, so a change of URL shape is one edit. Guest pages use
 * the event's short code when it has one (`/AB23CD`, `/AB23CD/k7q2mx9p`); before migration
 * 202610210004 events have no code and the older `/e/{slug}` form is used. A guard test fails when
 * a path is written by hand elsewhere.
 */

type EventRef = { id: string; slug: string; code?: string | null; event_kind?: string };
type InvitationRef = { token: string; short_token?: string | null };
const enc = encodeURIComponent;

/* Guest pages */

/**
 * Friday Sharing (CSR) has no code in its addresses: /friday-sharing is the latest published one,
 * and /admin/friday-sharing its admin. It is a yearly event, so there is one at a time.
 */
export const FRIDAY_SHARING_PATH = "/friday-sharing";
const FRIDAY_SHARING_ADMIN = "/admin/friday-sharing";
/**
 * Panduan lokasi has a fixed English address in the same way: /your-visit is the latest published
 * one, /admin/your-visit its editor. One at a time, like Friday Sharing.
 */
export const PLACE_GUIDE_PATH = "/your-visit";
export const PLACE_GUIDE_ADMIN = "/admin/your-visit";
/**
 * Welcome (Kunjungan Kantor) names the guest in its address: /welcome/{slug}, e.g. /welcome/vortex,
 * and /welcome/{slug}/{short} for a personal link. Several visits run at once, so each has its own.
 */
export const WELCOME_PATH = "/welcome";

export function eventPath(event: EventRef): string {
  if (event.event_kind === "csr") return FRIDAY_SHARING_PATH;
  if (event.event_kind === "panduan") return PLACE_GUIDE_PATH;
  if (event.event_kind === "kunjungan") return `${WELCOME_PATH}/${enc(event.slug)}`;
  return event.code ? `/${event.code}` : `/e/${enc(event.slug)}`;
}

export function invitationPath(event: EventRef, invitation: InvitationRef): string {
  if (event.event_kind === "kunjungan" && event.code && invitation.short_token) return `${eventPath(event)}/${invitation.short_token}`;
  return event.code && invitation.short_token ? `/${event.code}/${invitation.short_token}` : `/e/${enc(event.slug)}/i/${invitation.token}`;
}

export const ticketPath = (event: EventRef, invitation: InvitationRef) => `${invitationPath(event, invitation)}/tiket`;
/** The thank-you page the host sends after the visit, whatever the date says; personal when sent to one guest. */
export const thanksPath = (event: EventRef, invitation?: InvitationRef) => `${invitation ? invitationPath(event, invitation) : eventPath(event)}/terima-kasih`;
export const galleryPath = (event: EventRef) => `${eventPath(event)}/galeri`;
export const photoDownloadPath = (event: EventRef, photoId: string) => `${galleryPath(event)}/${photoId}/unduh`;
/** Studio Poster, where a guest makes and downloads their own poster. */
export const posterPath = (event: EventRef) => `${eventPath(event)}/poster`;
export function calendarPath(event: EventRef, query: Record<string, string> = {}): string {
  const search = new URLSearchParams(query).toString();
  return `${eventPath(event)}/kalender.ics${search ? `?${search}` : ""}`;
}

/** The offline copy of guest pages (public/sw.js) and the part of the site it may cover. */
export const guestServiceWorker = { url: "/sw.js", scope: "/", legacyScope: "/e/" } as const;

/** The address a staff phone opens when it scans a guest's ticket QR. */
export const ticketScanPath = (code: string) => `/admin/checkin/${code}`;

/** `origin` + path, for links that leave the site: WhatsApp, QR, calendar, link previews. */
export const absolute = (origin: string, path: string) => `${origin.replace(/\/$/, "")}${path}`;

/* Admin pages */

/** The admin's own pages: the event list, the super admin's dashboard, signing in, and signing out (POST). */
export const ADMIN_HOME = "/admin";
export const SUPER_ADMIN_HOME = "/admin/super";
/** Super admin's places, each a page in its side menu (6 Nov 2026). */
export const superAdminPath = {
  team: "/admin/super/tim",
  templates: "/admin/super/templat",
  /** Older address of Visibilitas acara; it now lives on the templates page. */
  visibility: "/admin/super/visibilitas",
  modules: "/admin/super/modul",
  access: "/admin/akses",
  /** Akses admin (13 Nov 2026): who signs in to the admin with their own account, and what they open. */
  admins: "/admin/super/admin",
  /** Voucher re-roll (18 Nov 2026): every re-roll voucher from WLM's Hadiah, to cancel, refund, restore, or give. */
  vouchers: "/admin/super/voucher",
  /** Halaman utama (26 Nov 2026): which look the front page (journey.werkudara.group) shows. */
  home: "/admin/super/beranda",
  /** Asisten AI (9 Des 2026): the AI providers' keys, models and effort, for the assistant the tasks call. */
  ai: "/admin/super/asisten-ai",
};
/** Asisten AI: GET the providers (never a key), PUT one provider's change or { order } (super admin only). */
export const AI_SETTINGS_API = "/api/admin/ai";
/** Asisten AI: POST { provider } runs a small test with the saved key, model and effort. */
export const AI_TEST_API = "/api/admin/ai/test";
/** Asisten AI: GET ?provider= lists the models the saved key can use. */
export const AI_MODELS_API = "/api/admin/ai/models";
/** Uji baca foto: POST { action: "sample", count, filter } or { action: "run", id, provider?, effort? } (super admin only, writes nothing). */
export const AI_PROOF_TEST_API = "/api/admin/ai/uji-bukti";
/** The front page's look: GET, or PUT { style } (super admin). */
export const HOME_STYLE_API = "/api/admin/home-style";
/** Main WAM in Journey (20 Nov 2026): GET whether it shows, PUT { shown } (super admin only; hidden by default). */
export const MAIN_WAM_VISIBILITY_API = "/api/admin/wam2026-tampil";
/** Super admin's voucher re-roll: the list (GET), a voucher by hand (POST), or one voucher's correction (POST <id>). */
export const vouchersApi = (id?: string) => id ? `/api/admin/vouchers/${id}` : "/api/admin/vouchers";
/** The super admin's grants: the list, or one person's (PUT to save, DELETE to revoke). */
export const adminGrantsApi = (employeeId?: string) => employeeId ? `/api/admin/grants/${employeeId}` : "/api/admin/grants";
export const ADMIN_LOGIN = "/admin/login";
export const ADMIN_LOGOUT_API = "/api/auth/logout";

export type AdminTab = "summary" | "edit" | "invitations" | "responses" | "checkin" | "beo" | "beo-print" | "gallery" | "feedback" | "preview" | "donations" | "donations-report" | "donations-split";
const adminTabPaths: Record<AdminTab, string> = {
  summary: "/ringkasan", edit: "", invitations: "/undangan", responses: "/rsvp", checkin: "/checkin", beo: "/beo", "beo-print": "/beo/cetak",
  gallery: "/galeri", feedback: "/feedback", preview: "/preview", donations: "/donasi", "donations-report": "/donasi/laporan", "donations-split": "/donasi/pembagian",
};

/** Where an event opens from the list: a visit opens its step list (Ringkasan), the others their editor. */
export function adminEventHome(event: Pick<EventRef, "id" | "code" | "event_kind">): string {
  return adminEventPath(event, event.event_kind === "kunjungan" ? "summary" : "edit");
}

/**
 * An event's admin page: /admin/acara/{code}/… with the short code, or the id where only the id
 * is at hand or the event has no code yet. Both resolve to the same event.
 */
export function adminEventPath(event: Pick<EventRef, "id" | "code" | "event_kind"> | string, tab: AdminTab = "edit", query: Record<string, string> = {}): string {
  const search = new URLSearchParams(query).toString();
  if (typeof event !== "string" && event.event_kind === "csr") return `${FRIDAY_SHARING_ADMIN}${adminTabPaths[tab]}${search ? `?${search}` : ""}`;
  if (typeof event !== "string" && event.event_kind === "panduan") return `${PLACE_GUIDE_ADMIN}${adminTabPaths[tab]}${search ? `?${search}` : ""}`;
  const ref = typeof event === "string" ? event : event.code || event.id;
  return `/admin/acara/${ref}${adminTabPaths[tab]}${search ? `?${search}` : ""}`;
}

/* APIs */

export const guestApi = {
  rsvp: (event: EventRef, invitation?: InvitationRef) => invitation
    ? `/api/events/${enc(event.slug)}/i/${enc(invitation.token)}/rsvp`
    : `/api/events/${enc(event.slug)}/rsvp`,
  feedback: (event: EventRef) => `/api/events/${enc(event.slug)}/feedback`,
  opened: (event: EventRef, token: string) => `/api/events/${enc(event.slug)}/i/${token}/opened`,
  /** CSR: a donation, sent as a form with an optional proof of transfer. */
  donation: (event: EventRef) => `/api/events/${enc(event.slug)}/donation`,
};

/** Admin API for one event; `part` is the sub-resource, e.g. "beo", "gallery/<id>/complete". */
export function adminApi(eventId: string, part = "", query: Record<string, string> = {}): string {
  const search = new URLSearchParams(query).toString();
  return `/api/admin/events/${eventId}${part ? `/${part}` : ""}${search ? `?${search}` : ""}`;
}
export const adminEventsApi = "/api/admin/events";
/** Studio Poster design library: the list, or one design by id. */
/** Data karyawan: the list and import (super admin), the sheet check, or one person by id. */
export const employeesApi = (part: "" | "parse" | string = "") => `/api/admin/employees${part ? `/${part}` : ""}`;
/** Data karyawan (27 Nov 2026): its own admin app, given per person (was /admin/super/karyawan, which redirects). */
export const EMPLOYEES_ADMIN = "/admin/karyawan";
export const employeesAdminPath = { home: EMPLOYEES_ADMIN, structure: `${EMPLOYEES_ADMIN}/struktur`, import: `${EMPLOYEES_ADMIN}/impor` } as const;
export const posterDesignsApi = (id?: string) => `/api/admin/poster-designs${id ? `/${id}` : ""}`;
/** Tim Werkudara: the list, or one member by id. */
export const staffApi = (id?: string, query: Record<string, string> = {}) => {
  const search = new URLSearchParams(query).toString();
  return `/api/admin/staff${id ? `/${id}` : ""}${search ? `?${search}` : ""}`;
};

/*
 * WAM: Werkudara's own app for the Annual Meeting and the weeks leading to it (the Pra WAM phase,
 * shown as a notice inside the app, not a separate app). It is not an invitation, so it has no
 * event code: a fixed English address, its own sign-in per person, and its own tables (pw_*). Any
 * admin (HR) sets it up under /admin/wam; only Data karyawan stays with the super admin. The code
 * keeps the "praWam" names it started with.
 */
export const PRA_WAM_PATH = "/wam";
const WAM_API = "/api/wam";
export const praWamPath = {
  home: PRA_WAM_PATH,
  /**
   * Pra WAM's Beranda while Main WAM is on (mode uji for a penguji, mode semua for everyone), when /wam
   * itself opens Main WAM (docs/main-wam/KONTRAK.md §2): Pra WAM stays reachable by its address.
   */
  homePra: `${PRA_WAM_PATH}?versi=pra`,
  /** "Apa itu WAM?": the text written in Admin WAM, opened from Beranda. */
  about: `${PRA_WAM_PATH}/about`,
  /** The same page opened from Pengaturan, so its back arrow returns there. */
  aboutFromSettings: `${PRA_WAM_PATH}/about?dari=pengaturan`,
  login: (next?: string) => `${PRA_WAM_PATH}/login${next ? `?next=${enc(next)}` : ""}`,
  /**
   * Book: who has which room, per day, on the floor plan (was /wam/appraisal). With a booking id
   * that booking's detail opens (an agenda item links there).
   */
  appraisal: (date?: string, booking?: string) => {
    const search = new URLSearchParams(Object.entries({ date, booking }).filter((entry): entry is [string, string] => !!entry[1])).toString();
    return `${PRA_WAM_PATH}/book${search ? `?${search}` : ""}`;
  },
  /** The person's sessions, by day. */
  agenda: `${PRA_WAM_PATH}/agenda`,
  session: (id: string) => `${PRA_WAM_PATH}/sessions/${id}`,
  /** A session opened from Kelola acara: its page with the panitia's tools (9 Nov 2026). */
  managedSession: (id: string) => `${PRA_WAM_PATH}/sessions/${id}?dari=kelola`,
  /** Kelola acara → Dokumen: uploading documents and materials (moved out of the participant app, 9 Nov 2026). */
  manageDocuments: `${PRA_WAM_PATH}/manage/documents`,
  documents: `${PRA_WAM_PATH}/documents`,
  /** Timeline: Pra WAM's forums and events from Kelola acara → Jadwal sesi, for everyone to read. */
  timeline: `${PRA_WAM_PATH}/timeline`,
  notifications: `${PRA_WAM_PATH}/notifications`,
  /** Panitia and BOD: Ringkasan operasional. */
  dashboard: `${PRA_WAM_PATH}/manage`,
  /** BOD: everyone taking part, by department; read only. */
  people: `${PRA_WAM_PATH}/manage/people`,
  /** BOD: one participant's profile (Penpot B2), read only. */
  person: (id: string) => `${PRA_WAM_PATH}/manage/people/${id}`,
  /** BOD and panitia: survey results (Penpot B4); empty until surveys exist. */
  surveyResults: `${PRA_WAM_PATH}/manage/surveys`,
  /** Panitia and admin: food, allergies, prayer, readiness and shirt sizes from the questionnaire. */
  needs: `${PRA_WAM_PATH}/manage/kebutuhan`,
  /** BOD: the panitia's Ringkasan operasional, read only. */
  panitiaView: `${PRA_WAM_PATH}/manage?lihat=panitia`,
  /** BOD (24 Nov 2026): every figure and chart, so Ringkasan keeps what matters only. */
  analytics: `${PRA_WAM_PATH}/analitik`,
  /** Data kuesioner for BoD (24 Nov 2026): every summary, each person's answers BoD may read, Export. */
  bodSurvey: `${PRA_WAM_PATH}/analitik/kuesioner`,
  /** Tanya data (10 Des 2026): BoD asks the assistant about WAM data. */
  ask: `${PRA_WAM_PATH}/analitik/tanya`,
  /** Panitia: write announcements and see who has read them. */
  announcements: `${PRA_WAM_PATH}/manage/announcements`,
  /** Panitia: schedule change requests to answer. */
  requests: `${PRA_WAM_PATH}/manage/requests`,
  /** Panitia (and BOD, reading): every session, drafts included; the form to make or change one. */
  sessions: `${PRA_WAM_PATH}/manage/sessions`,
  newSession: `${PRA_WAM_PATH}/manage/sessions/new`,
  editSession: (id: string) => `${PRA_WAM_PATH}/manage/sessions/${id}`,
  /** Panitia: a session's QR to print, and who is present. */
  sessionAttendance: (id: string) => `${PRA_WAM_PATH}/manage/sessions/${id}/attendance`,
  /** Mode tablet (23 Nov 2026): panitia's tablet recognises faces at the door. */
  sessionFaceTablet: (id: string) => `${PRA_WAM_PATH}/manage/sessions/${id}/tablet`,
  /** What a session's printed QR holds: scanning it signs the person in. */
  checkIn: (token: string) => `${PRA_WAM_PATH}/check-in/${enc(token)}`,
  /** The in-app scanner, for phones whose camera app does not open links. */
  scan: `${PRA_WAM_PATH}/check-in`,
  /** Profil: the person's details and photo; settings are a separate page. */
  account: `${PRA_WAM_PATH}/account`,
  /** Pengaturan, pushed from Profil: password (`#password` opens it), theme, about, sign out. */
  settings: `${PRA_WAM_PATH}/settings`,
  /** Akses MCP on that page, for WAM 2026's Pengaturan: `versi=pra` keeps it reachable while WAM 2026 replaces /wam (src/lib/main-wam/takeover.ts). */
  mcp: `${PRA_WAM_PATH}/settings?versi=pra#mcp`,
  /** Right after the first sign-in: pick a new password, or skip for now. */
  newPassword: (next?: string) => `${PRA_WAM_PATH}/new-password${next ? `?next=${enc(next)}` : ""}`,
  /** Forgot password: ask for a link by email. */
  forgot: `${PRA_WAM_PATH}/forgot-password`,
  /** Where the emailed link lands to set a new password. Must be allowed in Supabase Auth redirect URLs. */
  resetPassword: `${PRA_WAM_PATH}/reset-password`,
  /**
   * Book with a sheet open, kept in the address so a reload reopens it: one booking (`booking`),
   * changing one (`edit`), or a new one (`new: "1"`, with the room and hours to start from).
   */
  bookSheet: (query: { date?: string; booking?: string; edit?: string; new?: "1"; room?: string; start?: string; end?: string } = {}) => {
    const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1])).toString();
    return `${PRA_WAM_PATH}/book${search ? `?${search}` : ""}`;
  },
  /** The booking form (was /wam/appraisal/book); with a booking id it edits that booking. */
  book: (query: { edit?: string; date?: string; room?: string; start?: string; end?: string } = {}) => {
    const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1])).toString();
    return `${PRA_WAM_PATH}/book/new${search ? `?${search}` : ""}`;
  },
  /** The personal questionnaire, at the address HR gives it (bawaannya /wam/kuesioner). */
  questionnaire: (slug: string) => `${PRA_WAM_PATH}/${enc(slug)}`,
  /** Rekan: the character cards of everyone who finished the questionnaire. */
  colleagues: `${PRA_WAM_PATH}/rekan`,
  /** Ukuran kaos (17 Des 2026): pick the shirt size, from the card on Beranda. */
  shirt: `${PRA_WAM_PATH}/ukuran-kaos`,
  /** Jejak karbon (24 Nov 2026): the calculator on a page of its own, from Beranda or Ringkasan BoD. */
  carbon: `${PRA_WAM_PATH}/jejak-karbon`,
  /** Christmas Tree Lighting (3 Des 2026): the wheel, a page of its own without the app's menus. */
  tree: `${PRA_WAM_PATH}/treelight`,
  /** Meeting HOD: meetings between department heads, for HODs only; a view of Book (the old address redirects there). */
  hod: `${PRA_WAM_PATH}/hod`,
  /** One colleague's card and what they share with colleagues. */
  colleague: (employeeId: string) => `${PRA_WAM_PATH}/rekan/${enc(employeeId)}`,
};
export const praWamApi = {
  login: `${WAM_API}/login`,
  logout: `${WAM_API}/logout`,
  password: `${WAM_API}/password`,
  forgot: `${WAM_API}/forgot-password`,
  resetPassword: `${WAM_API}/reset-password`,
  sessions: (id?: string) => `${WAM_API}/sessions${id ? `/${id}` : ""}`,
  /** PUT: the participant's own part of Jejak karbon (24 Nov 2026). */
  carbon: `${WAM_API}/carbon`,
  /** GET: this person's Christmas Tree Lighting (asked every few seconds until the spots open). */
  tree: `${WAM_API}/treelight`,
  sessionStatus: (id: string) => `${WAM_API}/sessions/${id}/status`,
  /** GET (panitia): Linimasa's week or day as PDF, Excel, or the WhatsApp text. */
  sessionsExport: (format: "pdf" | "xlsx" | "text", rentang: string, tanggal: string) => `${WAM_API}/sessions/export?${new URLSearchParams({ format, rentang, tanggal })}`,
  /** Data lengkap: every published meeting between two dates (either may be empty), with everyone in it (13 Nov 2026). */
  sessionsFullExport: (dari: string, sampai: string) => `${WAM_API}/sessions/export?${new URLSearchParams({ format: "lengkap", ...(dari ? { dari } : {}), ...(sampai ? { sampai } : {}) })}`,
  /** GET: everything Detail sesi shows, for the sheet over Agenda and Beranda. */
  sessionDetail: (id: string) => `${WAM_API}/sessions/${id}/detail`,
  /** GET: the session's QR as an A5 PDF to print; POST: a new QR (the printed one stops working). */
  sessionQr: (id: string) => `${WAM_API}/sessions/${id}/qr`,
  /** GET: who is present; POST: panitia marks someone present or not. */
  sessionAttendance: (id: string) => `${WAM_API}/sessions/${id}/attendance`,
  /** GET (panitia and BOD): one online check-in's Zoom screenshot, a redirect to storage. */
  attendanceProof: (sessionId: string, employeeId: string) => `${WAM_API}/sessions/${sessionId}/attendance/${employeeId}/proof`,
  /** POST {mode: "offline"} or {mode: "online", proof}: "Saya hadir", the participant signs in. */
  selfCheckIn: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/check-in`,
  /** POST {mime, size}: an upload address for the Zoom screenshot of an online check-in. */
  selfCheckInProof: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/check-in/proof`,
  /** POST: absen pakai wajah, step one; …/foto {token, mime, size} where the photo goes; …/kirim the face. */
  faceCheckIn: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/check-in/wajah`,
  faceCheckInPhoto: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/check-in/wajah/foto`,
  faceCheckInSubmit: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/check-in/wajah/kirim`,
  /** POST: one question to the assistant, with the turns before it. BoD only. */
  ask: `${WAM_API}/tanya`,
  invitation: `${WAM_API}/invitation`,
  /** PUT {size}: the person's own shirt size; choosing again replaces it. */
  shirt: `${WAM_API}/ukuran-kaos`,
  invitationCalendar: (sessionId: string) => `${WAM_API}/invitation/calendar?session=${sessionId}`,
  invitationSeat: (sessionId: string) => `${WAM_API}/invitation/seat?session=${sessionId}`,
  bodSurveyPerson: (employeeId: string) => `${WAM_API}/kuesioner/orang/${employeeId}`,
  bodSurveyExport: (isi: "jawaban" | "ringkasan") => `${WAM_API}/kuesioner/export?isi=${isi}`,
  faceTablet: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/tablet`,
  faceTabletRecord: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/tablet/catat`,
  /** POST (panitia): agree to a face check-in marked perlu cek. */
  attendanceFaceApprove: (sessionId: string, employeeId: string) => `${WAM_API}/sessions/${sessionId}/attendance/${employeeId}/wajah`,
  /** What holds each room on a day (bookings and sessions), for picking a session's room. */
  roomUses: (date: string) => `${WAM_API}/rooms?date=${date}`,
  /** What the booking form needs (the booking sheet over Timeline and Agenda): ?date= or ?edit=. */
  bookForm: (query: { date?: string; edit?: string; room?: string }) => `${WAM_API}/book-form?${new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1])).toString()}`,
  /** Documents: ask for an upload address, then register the uploaded file; one document by id. */
  documents: (id?: string) => `${WAM_API}/documents${id ? `/${id}` : ""}`,
  documentUpload: `${WAM_API}/documents/upload`,
  /** GET: the person's notifications; POST {id?}: mark one, or all, read. */
  notifications: `${WAM_API}/notifications`,
  /** Notifikasi di HP. GET: the key to subscribe with; POST {subscription, device}: this phone on; DELETE {endpoint}: off. */
  push: `${WAM_API}/push`,
  /** POST: a test notification to the person's own phones. */
  pushTest: `${WAM_API}/push/test`,
  /** POST: one test notification to the person's own phones after ±15 seconds, so the app can be closed meanwhile; answers {delay}. */
  pushTestLater: `${WAM_API}/push/test/nanti`,
  /** GET: which topics reach the person's phones (resolved with the defaults); PUT {prefs}: change them. */
  pushPrefs: `${WAM_API}/push/prefs`,
  /** GET: sent announcements with read counts; POST: send one (panitia). */
  announcements: `${WAM_API}/announcements`,
  /** DELETE: panitia removes one announcement. */
  announcement: (id: string) => `${WAM_API}/announcements/${id}`,
  /** Meeting HOD: POST a new meeting; with an id, POST {accept, note} (an invited HOD answers) or DELETE (the asker cancels). */
  hodMeetings: (id?: string) => `${WAM_API}/hod${id ? `/${id}` : ""}`,
  /** POST: a participant asks to move a session. */
  requestChange: (sessionId: string) => `${WAM_API}/sessions/${sessionId}/reschedule`,
  /** One request: POST {approve, note} (panitia answers), DELETE (the asker withdraws). */
  request: (id: string) => `${WAM_API}/requests/${id}`,
  /** Appraisal bookings: the day's schedule, a new booking, or one booking by id. */
  bookings: (id?: string, query: Record<string, string> = {}) => {
    const search = new URLSearchParams(query).toString();
    return `${WAM_API}/appraisal${id ? `/${id}` : ""}${search ? `?${search}` : ""}`;
  },
  /** Profile photo: DELETE removes the person's own photo. */
  photo: `${WAM_API}/photo`,
  /** POST {mime, size}: an upload address for a new profile photo. */
  photoStart: `${WAM_API}/photo/start`,
  /** POST: the photo is uploaded; check it and keep it. */
  photoConfirm: `${WAM_API}/photo/confirm`,
  /** GET: one person's photo (a redirect to storage); `v` changes with the photo, so caches refresh. */
  photoOf: (employeeId: string, version?: string) => `${WAM_API}/photo/${employeeId}${version ? `?v=${enc(version)}` : ""}`,
  /** GET: my questionnaire answers and progress. */
  questionnaire: `${WAM_API}/questionnaire`,
  /** PUT {question, value}: save one named answer. */
  questionnaireAnswer: `${WAM_API}/questionnaire/answer`,
  /** POST {answers}: send the anonymous section, once. */
  questionnaireAnonymous: `${WAM_API}/questionnaire/anonymous`,
  /** GET: my character card, if drawn; POST: draw it once I have finished (never again after). */
  questionnaireCard: `${WAM_API}/questionnaire/card`,
  /** GET: one picture of the card catalog (a character by id, a look part by number); `v` changes with the picture. */
  cardArt: (kind: string, ref: string, version?: string) => `${WAM_API}/card-art/${enc(kind)}/${enc(ref)}${version ? `?v=${enc(version)}` : ""}`,
};
/** Admin WAM: the WAM settings in the regular admin, one page per section (src/components/admin/wam/sections.ts). */
export const WAM_ADMIN = "/admin/wam";
export const wamAdminPath = {
  /** Ringkasan: the key numbers and a way into every section. */
  home: WAM_ADMIN,
  accounts: `${WAM_ADMIN}/akun`,
  /** Akun dan peran, tab Peran: what each role does and which go together. */
  roles: `${WAM_ADMIN}/akun/peran`,
  /** "Lupa password" requests waiting for an answer. */
  resetRequests: `${WAM_ADMIN}/permintaan-reset`,
  rooms: `${WAM_ADMIN}/ruang`,
  events: `${WAM_ADMIN}/acara`,
  about: `${WAM_ADMIN}/apa-itu-wam`,
  /** Jejak karbon: the group trip, nights and meals, and who travels on their own (24 Nov 2026). */
  carbon: `${WAM_ADMIN}/jejak-karbon`,
  /** The app's theme for everyone: Dream Out Loud or Werkudara, each light and dark. */
  theme: `${WAM_ADMIN}/tema`,
  /** Akun uji (24 Nov 2026): accounts that try Misi Perjalanan and Jejak karbon before the event. */
  testAccounts: `${WAM_ADMIN}/akun-uji`,
  /** Misi Perjalanan (24 Nov 2026): the rooms, the HoD in them with quiz hints, and the BoD. */
  mission: `${WAM_ADMIN}/misi-perjalanan`,
  /** Christmas Tree Lighting: sessions, spots, who takes part, the draw, opening the spots. */
  tree: `${WAM_ADMIN}/treelight`,
  /** Undangan (14 Des 2026): who answered each ITAMxBOD invitation. */
  invitations: `${WAM_ADMIN}/undangan`,
  /** Ukuran kaos (17 Des 2026): the count per size for the order, and who has not chosen. */
  shirts: `${WAM_ADMIN}/ukuran-kaos`,
  /** Denah duduk (15 Des 2026): the panitia seats everyone in the ITAMxBOD sessions; `?sesi=<id>` picks the session. */
  seating: `${WAM_ADMIN}/denah-duduk`,
  /** TV Announcement: the office TVs, their pictures, and how long each stays. */
  tv: `${WAM_ADMIN}/tv`,
  /** The board as a TV plays it, for the signed-in admin (no TV key). */
  tvPreview: `${WAM_ADMIN}/tv/pratinjau`,
  /** Telegram: the MoM bot, its webhook, and the group of each department (12 Nov 2026). */
  telegram: `${WAM_ADMIN}/telegram`,
  /** Arsip MoM: every sent MoM with its PDF and photos, in folders, with exports (12 Nov 2026). */
  momCabinet: `${WAM_ADMIN}/arsip-mom`,
  /** The personal questionnaire: content, settings, progress, and the HR-locked answers. */
  questionnaire: {
    content: `${WAM_ADMIN}/kuesioner`,
    settings: `${WAM_ADMIN}/kuesioner/pengaturan`,
    progress: `${WAM_ADMIN}/kuesioner/progres`,
    hrData: `${WAM_ADMIN}/kuesioner/data-hr`,
    /** One table: a row per person, a column per question, every answer (11 Nov 2026; was charts and quotes). */
    recap: `${WAM_ADMIN}/kuesioner/rekap`,
    /** Excel per section, by read level; HR answers only with Data HR open. */
    export: `${WAM_ADMIN}/kuesioner/ekspor`,
    /** Room pairing for the stay (Data HR open). */
    rooms: `${WAM_ADMIN}/kuesioner/kamar`,
    /** The character cards: catalog, rules, levels and odds, pictures, and the cards drawn. */
    cards: `${WAM_ADMIN}/kuesioner/kartu`,
  },
};
/** Admin WAM, the questionnaire's content and settings (any admin). */
/** Ukuran kaos' .xlsx for the order (Admin WAM → Ukuran kaos). */
export const SHIRT_ADMIN_EXPORT = "/api/admin/wam/ukuran-kaos/export";
/** PUT: when people may choose their shirt size (the switch and the optional start and end). */
export const SHIRT_ADMIN_WINDOW = "/api/admin/wam/ukuran-kaos/jendela";
const QUESTIONNAIRE_ADMIN_API = "/api/admin/wam/questionnaire";
export const praWamQuestionnaireApi = {
  /** PATCH: the form's name, address, status, texts and dates. */
  form: QUESTIONNAIRE_ADMIN_API,
  /** POST: a new section at the end. */
  sections: `${QUESTIONNAIRE_ADMIN_API}/sections`,
  /** PATCH one section; DELETE removes it, or hides it once it has answers. */
  section: (sectionId: string) => `${QUESTIONNAIRE_ADMIN_API}/sections/${sectionId}`,
  /** POST: a new question at the end of a section. */
  questions: `${QUESTIONNAIRE_ADMIN_API}/questions`,
  /** PATCH one question (a move between sections included); DELETE removes it, or hides it once it has answers. */
  question: (questionId: string) => `${QUESTIONNAIRE_ADMIN_API}/questions/${questionId}`,
  /** PUT {sections} or {sectionId, questions}: a new order. */
  order: `${QUESTIONNAIRE_ADMIN_API}/order`,
  /** GET: who started, who finished, by department. */
  progress: `${QUESTIONNAIRE_ADMIN_API}/progress`,
  /** POST: "Hapus sekarang", the stay and health data, from the date set in Pengaturan. */
  purge: `${QUESTIONNAIRE_ADMIN_API}/purge`,
  /** DELETE {who: "pilih", employeeIds} or {who: "semua", confirm}: Rekap's Hapus jawaban (12 Nov 2026). */
  answers: `${QUESTIONNAIRE_ADMIN_API}/answers`,
  /** POST {who}: "Ingatkan yang belum", a WAM notification to those not done. */
  remind: `${QUESTIONNAIRE_ADMIN_API}/remind`,
  /** GET: Rekap's table (one row per person, one column per question, HR included) as .xlsx; logged as `ekspor`. */
  table: `${QUESTIONNAIRE_ADMIN_API}/table`,
  /** GET ?bagian=<section key>: the answers as .xlsx; with HR answers only when Data HR is open, then logged as `ekspor`. */
  export: (section?: string) => `${QUESTIONNAIRE_ADMIN_API}/export${section ? `?bagian=${encodeURIComponent(section)}` : ""}`,
};
/** Admin WAM, room pairing for the WAM stay (admin + Data HR open). Not the meeting rooms (praWamRoomsApi). */
const STAY_ADMIN_API = `${QUESTIONNAIRE_ADMIN_API}/rooms`;
export const praWamStayApi = {
  /** POST {text}: rooms, one per line ("208, Twin bed, 2"). */
  rooms: STAY_ADMIN_API,
  /** PATCH {name?, kind?, capacity?, reviewed?}; DELETE (its people go back to waiting). */
  room: (roomId: string) => `${STAY_ADMIN_API}/${roomId}`,
  /** PUT {employeeId, roomId | null}. */
  place: `${STAY_ADMIN_API}/place`,
  /** PUT {employeeId, otherId}: the two swap beds (one of them may be waiting). */
  swap: `${STAY_ADMIN_API}/swap`,
  /** POST: fill free beds with a suggestion. */
  suggest: `${STAY_ADMIN_API}/suggest`,
  /** POST: everyone back to waiting. */
  clear: `${STAY_ADMIN_API}/clear`,
  /** PUT {published}. */
  publish: `${STAY_ADMIN_API}/publish`,
};
/** Admin WAM, the character cards of the questionnaire (any admin). */
const CARDS_ADMIN_API = `${QUESTIONNAIRE_ADMIN_API}/cards`;
export const praWamCardsApi = {
  /** GET: the catalog and the cards drawn so far; POST: a new character. */
  catalog: CARDS_ADMIN_API,
  /** PATCH: one character's texts, rules and visibility; DELETE removes it, or hides it once someone has it. */
  character: (cardId: string) => `${CARDS_ADMIN_API}/${cardId}`,
  /** PUT {tiers}: names, colours, odds (adding up to 100 %) and caps of the levels. */
  tiers: `${CARDS_ADMIN_API}/tiers`,
  /** DELETE: the trial cards drawn while the form was a draft. */
  trials: `${CARDS_ADMIN_API}/trials`,
  /** POST {kind, ref, mime, size}: an upload address for one picture of the catalog. */
  /** DELETE: the characters' old anime pictures (13 Nov 2026). */
  characterArt: `${CARDS_ADMIN_API}/art`,
  artStart: `${CARDS_ADMIN_API}/art/start`,
  /** POST: the picture is uploaded; check it and keep it. */
  artConfirm: `${CARDS_ADMIN_API}/art/confirm`,
};
/**
 * Admin WAM, Data HR: opening it with the WAM email of a person on the HR access list (30 minutes
 * on this device) and locking it again, the locked data (who answered HR questions, one person's
 * answers, the access log), and the list itself (the super admin adds and removes people).
 */
const QUESTIONNAIRE_HR_API = `${QUESTIONNAIRE_ADMIN_API}/hr`;
export const praWamHrApi = {
  /** POST {employeeId}: super admin gives one person Data HR access. */
  access: `${QUESTIONNAIRE_HR_API}/access`,
  /** DELETE: super admin takes one person's Data HR access away. */
  accessPerson: (employeeId: string) => `${QUESTIONNAIRE_HR_API}/access/${employeeId}`,
  /** POST {email}: unlock Data HR on this device as that person. */
  unlock: `${QUESTIONNAIRE_HR_API}/unlock`,
  /** POST: lock Data HR on this device now. */
  lock: `${QUESTIONNAIRE_HR_API}/lock`,
  /** GET: people who answered any HR question (unlocked only). */
  people: `${QUESTIONNAIRE_HR_API}/person`,
  /** GET: one person's HR answers (unlocked only; logged). */
  person: (employeeId: string) => `${QUESTIONNAIRE_HR_API}/person/${employeeId}`,
  /** GET: the latest HR access log (unlocked only). */
  log: `${QUESTIONNAIRE_HR_API}/log`,
};
/** Admin WAM: the account list and creating accounts, or one person's roles, email and password reset. */
export const praWamAccountsApi = (employeeId?: string) => `/api/admin/wam/accounts${employeeId ? `/${employeeId}` : ""}`;
/** Admin WAM: GET the "Lupa password" requests; with an id, PATCH {action: "reset" | "tolak"} answers one. */
export const praWamResetRequestsApi = (requestId?: string) => `/api/admin/wam/reset-requests${requestId ? `/${requestId}` : ""}`;
/** Admin WAM: PATCH one room's capacity, fewest people, bookable and floor plan spot. */
export const praWamRoomsApi = (roomId: string) => `/api/admin/wam/rooms/${roomId}`;
/** Denah duduk ITAMxBOD: PUT seats one chair, POST { action: "auto" | "clear" } fills or empties a session's plan. */
export const wamAdminSeatsApi = "/api/admin/wam/denah-duduk";
/** Admin WAM: add a room (POST). */
export const praWamRoomsCreateApi = "/api/admin/wam/rooms";
/** Admin WAM: import units and positions from the Data karyawan workbook. */
export const praWamUnitsApi = "/api/admin/wam/units";
/** Admin WAM: one event's status and modules. */
export const praWamEventsApi = (eventId: string) => `/api/admin/wam/events/${eventId}`;
/** PUT {forum, rapat, acara, berdua}: which meetings need a MoM (Admin WAM → Acara, any admin). */
export const praWamMinutesRuleApi = "/api/admin/wam/minutes-rule";
/** Admin WAM: PUT saves the "Apa itu WAM?" text, DELETE goes back to the default text. */
export const praWamAboutApi = "/api/admin/wam/about";
/** Admin WAM → Jejak karbon: PUT the setup, POST {id} sends someone back to the group trip. */
export const praWamCarbonApi = "/api/admin/wam/jejak-karbon";
/** Admin WAM: PUT the app settings, e.g. whether Book shows the floor plan. */
export const praWamSettingsApi = "/api/admin/wam/settings";
/** Admin WAM → Tema aplikasi (any admin). */
export const praWamThemeApi = "/api/admin/wam/theme";
/** PUT: the Akun uji list and whether Jejak karbon shows only to them. */
export const praWamTestAccountsApi = "/api/admin/wam/akun-uji";
/** PUT: Misi Perjalanan's room list (the old one kept as a backup first). */
export const praWamMissionApi = "/api/admin/wam/misi-perjalanan";
/** PUT: the sessions that open Misi Perjalanan. */
export const praWamMissionSessionsApi = "/api/admin/wam/misi-perjalanan/sesi";
/** PUT the setup; POST {action: "acak" | "buka" | "tutup"}: draw, open or close the spots. */
export const praWamTreeApi = "/api/admin/wam/treelight";
/** The TV board for the panitia (3 Des 2026): the same board the office TV shows, live, behind the admin sign-in (no TV address needed). */
export const praWamTreeTvApi = `${praWamTreeApi}/tv`;
/** GET, PUT {sessionIds, songs}: the songs participants read in those sessions' detail (10 Dec 2026). */
export const praWamSongsApi = `${praWamTreeApi}/lirik`;
/** GET, PUT {sessionIds, announced, dresscode, album, groups}: Kelompok sesi (10 Dec 2026). */
export const praWamGroupsApi = `${praWamTreeApi}/kelompok`;
export const praWamTreeTvPhoto = (employeeId: string) => `${praWamTreeTvApi}/foto/${employeeId}`;
export const praWamTreeTvPath = `${wamAdminPath.tree}/tv`;

/*
 * Main WAM (17 Nov 2026, docs/main-wam/KONTRAK.md): the app during WAM itself (5–8 Jan 2027), inside
 * /wam with the same account and the same session, hidden until Admin WAM → Main WAM → Pengaturan
 * turns it on. Every page and API of every screen is listed here at once, so the agents building the
 * screens never edit this file: a new address is a change to the contract (KONTRAK §5).
 * Areas: A peserta, B momen, C panitia/BOD, D modul, E admin; fondasi for what is shared.
 */
/** Published address (21 Nov 2026): /wam2026. next.config.ts rewrites it to the folder src/app/wam/acara and sends the old /wam/acara here. */
export const MAIN_WAM_PATH = "/wam2026";
const MAIN_WAM_API = `${WAM_API}/acara`;
/** "?a=1&b=2" from the values that are set, or "". */
const mwQuery = (values: Record<string, string | number | undefined | null | false>) => {
  const search = new URLSearchParams(Object.entries(values).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== null && entry[1] !== false && entry[1] !== "").map(([key, value]) => [key, String(value)])).toString();
  return search ? `?${search}` : "";
};
export type MainWamMomentsFilter = { sesi?: string; foto?: string };
export type MainWamPhotosFilter = { lihat?: "semua" | "saya" | "instan"; sesi?: string };
export const mainWamPath = {
  /* A · peserta */
  /** Beranda (P01/P02; BOD B01 and panitia K01 add their card). */
  home: MAIN_WAM_PATH,
  /** O02 Masuk, Main WAM's own sign-in (same account and API as WAM); `next` is where to go after. */
  login: (next?: string) => `${MAIN_WAM_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
  /** O03 Izin notifikasi, once after the first sign-in. */
  onboarding: `${MAIN_WAM_PATH}/mulai`,
  /** N01 Notifikasi, from the bell on Beranda only. */
  notifications: `${MAIN_WAM_PATH}/notifikasi`,
  /** P03 Agenda, on a day of the event (1–4; none = today, or day 1 before the event). */
  agenda: (day?: number) => `${MAIN_WAM_PATH}/agenda${mwQuery({ hari: day })}`,
  /** P03 Agenda on a Persiapan day before the first day ("H-3": `daysBefore` 3; module ceklis). */
  agendaPrep: (daysBefore: number) => `${MAIN_WAM_PATH}/agenda${mwQuery({ hari: `h${daysBefore}` })}`,
  /** P04 Detail sesi. */
  session: (id: string) => `${MAIN_WAM_PATH}/agenda/${enc(id)}`,
  /** P05 Saya (BOD: P05B with Akses MCP). */
  me: `${MAIN_WAM_PATH}/saya`,
  /** L01 Kamar (penghuni berapa pun, check-in/out, bantuan kamar). */
  room: `${MAIN_WAM_PATH}/saya/kamar`,
  /** Kartu tokoh (owner, 30 and 31 Dec 2026): one's own character card, then everyone's, with MBTI and team role, opened from Saya. Outside /saya, so the room is not read for it. */
  characters: `${MAIN_WAM_PATH}/tokoh`,
  /** Rincian poin (owner, 25 Dec 2026): what the person's points and the kelompok's are made of, and every row that earned them. */
  pointHistory: `${MAIN_WAM_PATH}/saya/poin`,
  /** Kartu selamat datang di kamar (Kiriman spesial, 28 Dec 2026). */
  roomWelcome: `${MAIN_WAM_PATH}/selamat-datang`,
  /** Undangan Award Night (Kiriman spesial, 23 Dec 2026): the envelope, then the invitation. */
  awardNight: `${MAIN_WAM_PATH}/award-night`,
  /** WAM 2026 Wrapped (Kiriman spesial): the story, then the 9:16 share card. */
  wrapped: `${MAIN_WAM_PATH}/wrapped`,
  /** Navigator WAM (23 Dec 2026): the participants' favourite snacks, recap and per person (questionnaire 21b and 21c only). */
  navigatorSnacks: `${MAIN_WAM_PATH}/navigator/cemilan`,
  /** Navigator WAM: fill Jejak karbon for participants who have not filled it (never over an existing entry). */
  navigatorCarbon: `${MAIN_WAM_PATH}/navigator/karbon`,
  /** E01 Jejak karbon (module karbon): total, per person, where it comes from. `from`: the tab it was opened from (Beranda by default, or Saya), so that tab stays lit. */
  carbon: (from?: "saya") => `${MAIN_WAM_PATH}/jejak-karbon${from === "saya" ? "/saya" : ""}`,
  /** Peta sekitar hotel (module peta, KONTRAK 47): the map of the 3 km around the hotel. `from` "saya" keeps the Saya tab lit (the row in Saya); `place` opens one place over the map ("hotel" = the Hotel pin). */
  map: (options: { from?: "saya"; place?: string } = {}) => `${MAIN_WAM_PATH}/peta${options.from === "saya" ? "/saya" : ""}${mwQuery({ tempat: options.place })}`,
  /** L03 Perjalanan, berangkat (default) or pulang. */
  travel: (direction?: "berangkat" | "pulang") => `${MAIN_WAM_PATH}/saya/perjalanan${mwQuery({ arah: direction === "pulang" ? "pulang" : undefined })}`,
  /** L04 Panduan: Denah, Hotel & fasilitas, Dress code, Tata tertib. */
  guides: `${MAIN_WAM_PATH}/saya/panduan`,
  guide: (slug: string) => `${MAIN_WAM_PATH}/saya/panduan/${enc(slug)}`,
  /** S02 Pengaturan: Notifikasi (izin di HP ini), Ganti password, versi. */
  settings: `${MAIN_WAM_PATH}/saya/pengaturan`,
  /** Bantuan: how to use the app, common questions and the panitia contact. A page of its own, not a sheet. */
  help: `${MAIN_WAM_PATH}/saya/bantuan`,
  /** Panduan misi (owner, 25 Dec 2026): how to do a mission and how points count, opened from Misi. */
  pointGuide: `${MAIN_WAM_PATH}/misi/poin`,
  /** Poin kelompok (owner, 29 Dec 2026): which points count in full for the team and which as the members' average, opened from Panduan dan bantuan and Panduan misi only. */
  teamPoints: `${MAIN_WAM_PATH}/saya/kelompok/poin`,
  /** Gelanggang Nusantara (owner, 29 Dec 2026; first WAM Olympics): the live scores, the medal table and who won each sport, opened from Detail sesi. */
  olympicsResults: `${MAIN_WAM_PATH}/olympics`,
  /** Klasemen WAM: the ranking of the kelompok. A peserta once the ranking switch is on; BOD and Panitia WAM always. Opened from Saya, Beranda and Monitoring. */
  standings: `${MAIN_WAM_PATH}/klasemen`,
  /** The Pasar Loop (owner, 29 Dec 2026): the guide and the kelompok's worksheet, opened from Detail sesi. */
  pasar: `${MAIN_WAM_PATH}/pasar`,
  /** AI Lab (owner, 30 Dec 2026): a short description and the kelompok's files, opened from Detail sesi. */
  aiLab: `${MAIN_WAM_PATH}/ai-lab`,
  /** Dresscode dan bawaan (23 Dec 2026): what to wear at each activity and what to bring; `activity` jumps to its section (#award). */
  /** The hotel's own page: rooms, places to eat, facilities, rides (owner, 31 Dec 2026). */
  hotel: `${MAIN_WAM_PATH}/hotel`,
  dresscode: (activity?: string) => `${MAIN_WAM_PATH}/dresscode${activity ? `#${enc(activity)}` : ""}`,
  /** Pilihan peserta (21c): the choices that reached me (open first), and one choice to answer. */
  choices: `${MAIN_WAM_PATH}/pilihan`,
  choice: (id: string) => `${MAIN_WAM_PATH}/pilihan/${enc(id)}`,
  /** Vote menu makan (28 Dec 2026): what to eat at the three meals, one page. */
  meals: `${MAIN_WAM_PATH}/makan`,

  /* B · momen */
  /** M01–M03 Momen, the stack: Semua or Kelompokku, one session, opening at one photo. */
  moments: (filter: MainWamMomentsFilter = {}) => `${MAIN_WAM_PATH}/momen${mwQuery(filter)}`,
  /** M01 Instan (tumpukan foto swipe penuh layar, tanpa bar bawah). */
  instan: (filter: MainWamMomentsFilter = {}) => `${MAIN_WAM_PATH}/momen/instan${mwQuery(filter)}`,
  /** U01–U05 Kamera: `sesi` overrides the automatic tag ("umum" = no tag); `ke: "instan"` (from the Instan screen) sends an Instan, otherwise a Timeline post. */
  camera: (filter: { sesi?: string; ke?: "instan" } = {}) => `${MAIN_WAM_PATH}/momen/kamera${mwQuery(filter)}`,
  /** M05 Galeri (the icon in Momen's bar): the tabs Fotoku (default), Ditandai (the photos others tagged me in) and Fotografer (the photographers' albums); `album` opens one album of Fotografer. */
  gallery: (tab?: "ditandai" | "fotografer" | "tim", album?: string) => `${MAIN_WAM_PATH}/momen/galeri${mwQuery({ tab, album: tab === "fotografer" || tab === "tim" ? album : undefined })}`,
  /** M06 Mozaik; `mark` turns "Tandai fotoku" on. */
  mosaic: (mark = false) => `${MAIN_WAM_PATH}/momen/mozaik${mwQuery({ tandai: mark ? "1" : undefined })}`,

  /* C · panitia and BOD */
  /** The hub behind the fifth tab: Lapangan (Navigator WAM) or Monitoring (Panitia WAM); the tools below open from it. */
  committee: `${MAIN_WAM_PATH}/kelola`,
  /** K02 Rundown live, on a day (1–4). */
  rundownLive: (day?: number) => `${MAIN_WAM_PATH}/kelola/rundown${mwQuery({ hari: day })}`,
  /** K05 Absen sesi: who is present, Catat hadir. */
  attendanceManual: (sessionId?: string) => `${MAIN_WAM_PATH}/kelola/absen${mwQuery({ sesi: sessionId })}`,
  /** K05b Absen mode tablet: face check-in on panitia's tablet, full screen, several faces at once (module Absen QR). */
  attendanceTablet: (sessionId?: string) => `${MAIN_WAM_PATH}/kelola/absen/tablet${mwQuery({ sesi: sessionId })}`,
  /** K06 Kirim pengumuman. */
  announce: `${MAIN_WAM_PATH}/kelola/pengumuman`,
  /** Pilihan peserta, panitia (21c): every choice sent with its numbers, and one choice's result. */
  choicesManage: `${MAIN_WAM_PATH}/kelola/pilihan`,
  choiceManage: (id: string) => `${MAIN_WAM_PATH}/kelola/pilihan/${enc(id)}`,
  /** Atur kuota: the total, each option's stock, and the closing time of one choice (panitia). */
  choiceEdit: (id: string) => `${MAIN_WAM_PATH}/kelola/pilihan/${enc(id)}/atur`,
  /** K08 Moderasi Momen: Dilaporkan (default) or Disembunyikan. */
  moderation: (tab?: "dilaporkan" | "disembunyikan") => `${MAIN_WAM_PATH}/kelola/moderasi${mwQuery({ lihat: tab === "disembunyikan" ? tab : undefined })}`,
  /** K09 Kelompok: the kelompok, their names and koordinator, and who moves where (KONTRAK 49). */
  groupsManage: `${MAIN_WAM_PATH}/kelola/kelompok`,
  /** Unggah ke Galeri: the team's photos into the participants' Galeri (Navigator WAM and Panitia WAM). */
  teamGallery: `${MAIN_WAM_PATH}/kelola/galeri`,

  /* D · modul */
  /** A01 Scan QR absen in the app. */
  scan: `${MAIN_WAM_PATH}/absen`,
  /** What a session's printed QR holds: A02 tercatat, A03 belum dibuka, A04 sudah ditutup. */
  checkIn: (token: string) => `${MAIN_WAM_PATH}/absen/${enc(token)}`,
  /** T01–T03 Silent Meeting (the open one, or the one of a session). */
  silentMeeting: (sessionId?: string) => `${MAIN_WAM_PATH}/silent-meeting${mwQuery({ sesi: sessionId })}`,
  /** V01 Awarding: the categories. */
  awards: `${MAIN_WAM_PATH}/awarding`,
  /** V02 Pilih nominasi in one category. */
  awardCategory: (id: string) => `${MAIN_WAM_PATH}/awarding/${enc(id)}`,
  /** Misi (module misi): my points, the missions, and a mission's detail sheet. */
  missions: `${MAIN_WAM_PATH}/misi`,
  /** Peringkat: everyone ranked by points. */
  missionRank: `${MAIN_WAM_PATH}/misi/peringkat`,
  /** Kerjakan misi: the camera (foto) or the check-in (checkin) of one mission. */
  missionDo: (id: string) => `${MAIN_WAM_PATH}/misi/${enc(id)}/kerjakan`,
  /* Game: guess-the-spot, night-bingo, karaoke, wahana, vote (LAYAR_GAMES, src/lib/main-wam/layar.ts). */
  /** A game's screen for participants. */
  game: (game: string) => `${MAIN_WAM_PATH}/game/${enc(game)}`,
  /** The panitia's control of a game during the event. */
  gameControl: (game: string) => `${MAIN_WAM_PATH}/kelola/game/${enc(game)}`,
  /** Kendali Vote with this vote in front. */
  voteControl: (id: string) => `${MAIN_WAM_PATH}/kelola/game/vote${mwQuery({ vote: id })}`,
  /** How a game ended, for participants: open once the panitia announced it (RECAP_GAMES, src/lib/main-wam/rekap.ts). */
  gameRecap: (game: string) => `${MAIN_WAM_PATH}/game/${enc(game)}/rekap`,
  /** Every kelompok's result and photos in one game, and Umumkan rekap (panitia); `team` opens one kelompok. */
  gameResults: (game: string, team?: number) => `${MAIN_WAM_PATH}/kelola/game/${enc(game)}/hasil${team ? `?kelompok=${team}` : ""}`,
  /** The score and the time of one sport of Gelanggang Nusantara, kept at the court (Navigator WAM and Panitia WAM). */
  sportControl: (sportId: string) => `${MAIN_WAM_PATH}/kelola/game/olympics/${enc(sportId)}`,
  /** Which games show Lihat live to participants (panitia). */
  liveManage: `${MAIN_WAM_PATH}/kelola/game`,
  /** Who has filled Jejak karbon, and filling it for someone (panitia). */
  carbonManage: `${MAIN_WAM_PATH}/kelola/karbon`,
  /** Points typed per kelompok (Panitia WAM). */
  manualPoints: `${MAIN_WAM_PATH}/kelola/nilai`,
  /** Kunci game: every game's lock, open or shut (panitia). */
  locksManage: `${MAIN_WAM_PATH}/kelola/kunci`,
  /** Titik kumpul: turn a gathering point on, see who is there and where the others are (Panitia WAM). */
  gatherManage: `${MAIN_WAM_PATH}/kelola/titik`,
  /** Everyone's absen over all finished points (Panitia WAM). */
  gatherHistory: `${MAIN_WAM_PATH}/kelola/titik/rekap`,
  /** What the game's big screen shows, on a phone ("Lihat live"). */
  gameLive: (game: string) => `${MAIN_WAM_PATH}/game/${enc(game)}/live`,

  /* F · kuis (Kuis live, module kuis; docs/rancangan-kuis-wam.md) */
  /** A player's game: join, answer, see the result (Beranda's card "Kuis dimulai · Ikut"). */
  quiz: (quizId: string) => `${MAIN_WAM_PATH}/kuis/${enc(quizId)}`,
  /** The MC's control: Lanjut, Jeda, Batalkan (pengendali of the quiz, or Admin WAM). */
  quizControl: (quizId: string) => `${MAIN_WAM_PATH}/kuis/${enc(quizId)}/kendali`,
};
export const mainWamApi = {
  /* fondasi */
  /** GET: one image of the theme (KV slot), through this site; no sign-in (the splash shows before it). */
  themeImage: (slot: string, version?: string) => `${MAIN_WAM_API}/tema/${enc(slot)}${mwQuery({ v: version })}`,

  /* A · peserta (sign-in, password, push and profile photo stay on praWamApi) */
  /** GET: what Beranda shows, for a refresh in place. */
  home: `${MAIN_WAM_API}/beranda`,
  /** POST {question, history (at most the last 2 turns)} → {answer}: Tanya AI, read-only, as the signed-in person (24 Dec 2026). */
  ask: `${MAIN_WAM_API}/tanya`,
  /** GET: the choices that reached me (21c). */
  choices: `${MAIN_WAM_API}/pilihan`,
  /** GET {choice}: one choice as I see it; POST {optionIds} → {choice}: my answer, replacing an earlier one (21c). */
  choice: (id: string) => `${MAIN_WAM_API}/pilihan/${enc(id)}`,
  /** GET {meals}: the meal vote with my picks (null: not shown to me); POST {meal, picks} → {meals}: one meal saved. */
  meals: `${MAIN_WAM_API}/makan`,
  /** GET: one game's live view (counts and progress, never points), the phone's copy of its big screen. */
  layar: (game: string) => `${MAIN_WAM_API}/layar/${enc(game)}`,
  /** GET {games}: the games whose Lihat live is on for participants. */
  liveGames: `${MAIN_WAM_API}/layar`,
  /** GET: the board behind the fifth tab (what is open now and the next step of each game; Monitoring also who opened it); `fresh` skips the shared copy. */
  fieldBoard: (fresh = false) => `${MAIN_WAM_API}/kelola/lapangan${mwQuery({ segar: fresh ? 1 : undefined })}`,
  /** GET {locked}: the games that show only their guide now. */
  gameLocks: `${MAIN_WAM_API}/kunci`,
  /** PUT {game, choice} → {locks}: locks a game, opens it, or lets it follow its session (panitia). */
  labControl: `${MAIN_WAM_API}/kelola/ai-lab`,
  /** One file of any kelompok, for who runs the event (a redirect to private storage). */
  labControlFile: (groupId: string, id: string) => `${MAIN_WAM_API}/kelola/ai-lab/berkas?kelompok=${enc(groupId)}&id=${enc(id)}`,
  locksControl: `${MAIN_WAM_API}/kelola/kunci`,
  /** POST {run, position | state} → {open, arrived}: where this phone is, while a titik kumpul is on. */
  gather: `${MAIN_WAM_API}/titik`,
  /** GET: the open titik kumpul (or `run`) and its people; POST {action, …} → the same (panitia). */
  gatherControl: (run?: string) => `${MAIN_WAM_API}/kelola/titik${mwQuery({ kumpul: run })}`,
  /** PUT {game, on} → {games}: switches a game's Lihat live on or off (panitia). */
  liveControl: `${MAIN_WAM_API}/kelola/live`,
  /** GET: the open Vote umum session (else the next one) as I see it; POST {sessionId, scores} → the same: my ballot, while it is open (21b). */
  generalVote: `${MAIN_WAM_API}/vote`,
  /** GET: every Vote umum session, its count of voters and (closed) its three winners; POST {id, action: buka | tutup | tampilkan | sembunyikan} → the same (panitia). */
  generalVoteControl: `${MAIN_WAM_API}/kelola/vote`,
  /** GET: the rundown of the four days (published sessions). */
  agenda: `${MAIN_WAM_API}/agenda`,
  /** GET: one session's detail (P04). */
  session: (id: string) => `${MAIN_WAM_API}/agenda/${enc(id)}`,
  /** GET: one word that changes when a published session or travel step changes (an open app reloads its screen then). */
  scheduleVersion: `${MAIN_WAM_API}/agenda/versi`,
  /** POST {kind}: the person opened a Kiriman spesial (kamar, undangan, wrapped); its Beranda card goes. */
  specialOpened: `${MAIN_WAM_API}/kiriman/buka`,
  /** POST {itemId, checked} or {all: true}: tick an item of an agenda's checklist, or all of them (module ceklis). */
  checklist: (sessionId: string) => `${MAIN_WAM_API}/ceklis/${enc(sessionId)}`,
  /** GET: an item's photo, a redirect to storage (module ceklis). */
  checklistPhoto: (itemId: string, version?: string) => `${MAIN_WAM_API}/ceklis/foto/${enc(itemId)}${mwQuery({ v: version })}`,
  /** POST {size}: an upload address for my kelompok's photo (members only, at most 2 uploads per kelompok, migration 202612240001). */
  teamPhotoStart: `${MAIN_WAM_API}/kelompok/foto/unggah`,
  /** POST {key, token, size}: the photo is uploaded; check it, count the change and keep it. */
  teamPhotoConfirm: `${MAIN_WAM_API}/kelompok/foto/simpan`,
  /** GET: a kelompok's photo, a redirect to storage; `v` changes with the photo, so caches refresh. */
  teamPhoto: (groupId: string, version?: string) => `${MAIN_WAM_API}/kelompok/foto/${enc(groupId)}${mwQuery({ v: version })}`,
  /** GET: a roommate's profile (only answers marked "Rekan bisa lihat ini"); 404 unless we share the room (L01 Kamar). */
  roommate: (id: string) => `${MAIN_WAM_API}/kamar/${enc(id)}`,
  /** GET: anyone's profile in Kartu tokoh, the same view as a roommate's; 404 without a card. */
  colleague: (id: string) => `${MAIN_WAM_API}/tokoh/${enc(id)}`,
  /** GET: my notifications; POST {id?}: mark one, or all, read. */
  notifications: `${MAIN_WAM_API}/notifikasi`,
  /** GET: just the unread count ({unread}); the service worker's badge reads it (public/wam/sw.js). */
  unreadCount: `${MAIN_WAM_API}/notifikasi/hitung`,
  /** GET: a guide's file (Denah, PDF), a redirect to storage. */
  guideFile: (id: string) => `${MAIN_WAM_API}/panduan/${enc(id)}/berkas`,

  /* B · momen */
  /** GET: the stack or a list of photos (?lihat=&sesi=&sebelum=). */
  photos: (filter: MainWamPhotosFilter & { sebelum?: string } = {}) => `${MAIN_WAM_API}/momen${mwQuery(filter)}`,
  /** POST {clientId, sessionId, size, width, height, takenAt}: an upload address for one photo. */
  photoStart: `${MAIN_WAM_API}/momen/unggah`,
  /** POST {key, token, …}: the photo is uploaded; check it and keep it. */
  photoConfirm: `${MAIN_WAM_API}/momen/simpan`,
  /** GET ?sebelum=<cursor>: one page of the photos others tagged the person in (Galeri, tab Ditandai). */
  taggedPhotos: (before?: string) => `${MAIN_WAM_API}/momen/ditandai${mwQuery({ sebelum: before })}`,
  /** POST {ids}: photos the person has seen in the stack. */
  photosSeen: `${MAIN_WAM_API}/momen/dilihat`,
  /** GET: who took one photo the person may see, its session and time (the viewer); DELETE: Batalkan (within 5 s) or Hapus foto (owner). */
  photo: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}`,
  /** GET: the photo's file, small (stack, grid) or large; a redirect to storage. */
  /** kecil = 480 px, besar = 1600 px, ubin = 160 px (Mozaik). */
  photoFile: (id: string, size: "kecil" | "besar" | "ubin" = "besar") => `${MAIN_WAM_API}/momen/${enc(id)}/berkas${mwQuery({ ukuran: size })}`,
  /** GET: the large file as a download (Content-Disposition: attachment on the storage address), the same access as photoFile. */
  photoDownload: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}/berkas${mwQuery({ ukuran: "besar", unduh: "1" })}`,
  /** GET: the same large file but its bytes through the server (same-origin), for a browser whose storage does not allow reading it (ZIP and capture time). Used only when the direct address fails. */
  photoCopy: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}/berkas${mwQuery({ ukuran: "besar", unduh: "1", salin: "1" })}`,
  /* Galeri, tabs Fotografer and Tim WAM (keputusan 43): their albums; the same access as Momen. `id`: "fotografer", "tim" (PhotoSource) or an album's id, which stands for every album of the same source and session or day. */
  /** GET: the albums that have shown photos (with their photographer and a small cover). */
  photographerAlbums: `${MAIN_WAM_API}/fotografer`,
  /** GET ?sebelum=<cursor "f~…">: one page (60) of that scope, newest capture first; the first page carries the total. */
  photographerAlbum: (id: string, before?: string) => `${MAIN_WAM_API}/fotografer/album/${enc(id)}${mwQuery({ sebelum: before })}`,
  /** GET: a photo's file, a redirect to storage: sedang = 640 px, kecil = 320 px, besar = 2560 px. */
  photographerFile: (id: string, size: "kecil" | "sedang" | "besar" = "besar") => `${MAIN_WAM_API}/fotografer/foto/${enc(id)}/berkas${mwQuery({ ukuran: size })}`,
  /** GET: the 2560 px file as a download (Content-Disposition: attachment), the same access as photographerFile. What a later "Simpan banyak" calls once per photo. */
  photographerDownload: (id: string) => `${MAIN_WAM_API}/fotografer/foto/${enc(id)}/berkas${mwQuery({ ukuran: "besar", unduh: "1" })}`,
  /** GET: the 2560 px file's bytes through the server, only when the direct address cannot be read by the browser. */
  photographerCopy: (id: string) => `${MAIN_WAM_API}/fotografer/foto/${enc(id)}/berkas${mwQuery({ ukuran: "besar", unduh: "1", salin: "1" })}`,
  /* Pilih semua dan Unduh semua (keputusan 46): only the ids, capture times and sizes, many to a page, never the addresses. */
  /** GET ?sebelum=<cursor>: the ids of all of the person's own photos (Fotoku), 500 a page, newest first. */
  ownPhotoIds: (before?: string) => `${MAIN_WAM_API}/momen/daftar-id${mwQuery({ sebelum: before })}`,
  /** GET ?sebelum=<cursor>: the ids of all the photos that tag the person (Ditandai), the same rules as the tab. */
  taggedPhotoIds: (before?: string) => `${MAIN_WAM_API}/momen/ditandai/daftar-id${mwQuery({ sebelum: before })}`,
  /** GET ?sebelum=<cursor>: the ids of all shown photos of one photographer album, 500 a page, newest capture first. */
  photographerAlbumIds: (id: string, before?: string) => `${MAIN_WAM_API}/fotografer/album/${enc(id)}/daftar-id${mwQuery({ sebelum: before })}`,
  /** GET: siapa bereaksi apa (daftar); PUT: bereaksi; DELETE: batal bereaksi. */
  photoReaction: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}/reaksi`,
  /** GET: daftar komentar postingan; POST {body, parentId?}: kirim komentar. */
  photoComments: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}/komentar`,
  /** POST {reason}: Laporkan komentar, to panitia. */
  commentReport: (photoId: string, commentId: string) => `${MAIN_WAM_API}/momen/${enc(photoId)}/komentar/${enc(commentId)}/laporan`,
  /** POST {reason, note}: Laporkan foto (M04); DELETE: Tampilkan lagi (for the reporter). */
  photoReport: (id: string) => `${MAIN_WAM_API}/momen/${enc(id)}/laporan`,
  /** GET: the mosaic's tiles and progress. */
  mosaic: `${MAIN_WAM_API}/mozaik`,
  /** GET: one sheet of 100 small pictures; `mark` names what it holds. */
  mosaicSheet: (sheet: number, mark: string) => `${MAIN_WAM_API}/mozaik/lembar/${sheet}${mwQuery({ v: mark })}`,
  /** GET: who, what and when of a Mozaik photo that is not a Momen photo (a game's, a photographer's). */
  mosaicPhoto: (id: string) => `${MAIN_WAM_API}/mozaik/foto/${enc(id)}`,
  /** GET: that photo's large file (a redirect); `download` = as a file to save. */
  mosaicPhotoFile: (id: string, download = false) => `${MAIN_WAM_API}/mozaik/foto/${enc(id)}/berkas${mwQuery({ unduh: download ? "1" : undefined })}`,
  /** GET: a lighter copy of that photo, for the zoomed-in Mozaik. */
  mosaicPhotoView: (id: string, size: "kecil" | "sedang") => `${MAIN_WAM_API}/mozaik/foto/${enc(id)}/berkas${mwQuery({ ukuran: size })}`,

  /* C · panitia and BOD */
  /** PATCH {action: "jam" | "tempat" | "batal" | "kembali", version, …}: Ubah jam (K03), pindah tempat, batal/kembalikan; panitia. `version` = updated_at (409 bila sudah berubah). */
  rundownSession: (id: string) => `${MAIN_WAM_API}/kelola/rundown/${enc(id)}`,
  /** GET: Riwayat perubahan of the rundown. */
  rundownLog: `${MAIN_WAM_API}/kelola/rundown/riwayat`,
  /** GET: who is present at a session; POST {employeeId, present}: Catat hadir (K05). */
  attendance: (sessionId: string) => `${MAIN_WAM_API}/kelola/absen/${enc(sessionId)}`,
  /** POST {sessionId, faces: [{embedding, seenAt?}]}: who the faces in view are (only their numbers, never a picture), recorded as present (Absen mode tablet; panitia). */
  attendanceFace: `${MAIN_WAM_API}/kelola/absen/wajah`,
  /** POST {title, hours}: start an absen dadakan (a check-in that is not in the rundown). */
  attendanceAdhoc: `${MAIN_WAM_API}/kelola/absen/baru`,
  /** GET: sent announcements; POST: send one (K06). */
  announcements: `${MAIN_WAM_API}/kelola/pengumuman`,
  /** POST {title, body}: the announcement as a test push to the panitia's own phones only ("Kirim tes ke saya"). */
  announcementTest: `${MAIN_WAM_API}/kelola/pengumuman/tes`,
  /** PATCH {pinnedUntil}: unpin; DELETE: remove. */
  announcement: (id: string) => `${MAIN_WAM_API}/kelola/pengumuman/${enc(id)}`,
  /** GET: every choice sent, with its numbers (panitia, 21c). */
  choicesManage: `${MAIN_WAM_API}/kelola/pilihan`,
  /** GET {result}: one choice's result with who picked what; PATCH {action: "tutup" | "aktif" (notify) | "nonaktif" | "kosongkan"} → {result}; PUT the quota → {result} (panitia). */
  choiceManage: (id: string) => `${MAIN_WAM_API}/kelola/pilihan/${enc(id)}`,
  /** POST: a reminder note to everyone it reached who has not answered (panitia). */
  choiceRemind: (id: string) => `${MAIN_WAM_API}/kelola/pilihan/${enc(id)}/ingatkan`,
  /** GET: who picked what as a CSV file (panitia). */
  choiceExport: (id: string) => `${MAIN_WAM_API}/kelola/pilihan/${enc(id)}/unduh`,
  /** POST {input}, PUT {id, input}, DELETE {id}: the panitia's extra meals, trips and waste for Jejak karbon; each answers with the list. */
  carbonExtras: `${MAIN_WAM_API}/kelola/karbon`,
  /** GET: reported and hidden photos and comments (K08). */
  moderation: `${MAIN_WAM_API}/kelola/moderasi`,
  /** GET ?sebelum=<cursor>: photos the team sent to Galeri (a Navigator's own; Panitia WAM: everyone's). */
  fieldPhotos: (before?: string) => `${MAIN_WAM_API}/kelola/galeri${mwQuery({ sebelum: before })}`,
  /** POST, then POST: the two steps of an upload, as in the photographer portal. */
  fieldUpload: `${MAIN_WAM_API}/kelola/galeri/unggah`,
  fieldUploadConfirm: `${MAIN_WAM_API}/kelola/galeri/simpan`,
  /** DELETE: one of those photos. */
  fieldPhoto: (id: string) => `${MAIN_WAM_API}/kelola/galeri/foto/${enc(id)}`,
  /** POST {action: "sembunyikan" | "tampilkan" | "hapus", from}: keputusan moderasi (K08), panitia; hapus hanya foto yang sudah disembunyikan. */
  moderatePhoto: (id: string) => `${MAIN_WAM_API}/kelola/moderasi/${enc(id)}`,
  /** POST, the same decision for a comment (K08). */
  moderateComment: (id: string) => `${MAIN_WAM_API}/kelola/moderasi/komentar/${enc(id)}`,
  /** GET: the kelompok with their people (K09, panitia). */
  groupsBoard: `${MAIN_WAM_API}/kelola/kelompok`,
  /** POST {moves: [{employeeId, toGroupId}]}: people move between kelompok, all or nothing (K09, KONTRAK 49). */
  groupsMove: `${MAIN_WAM_API}/kelola/kelompok/pindah`,
  /** PATCH {name?, coordinatorId?}: rename a kelompok, or say who leads it (K09). */
  groupPatch: (id: string) => `${MAIN_WAM_API}/kelola/kelompok/${enc(id)}`,

  /* Game · Wahana Jatim Park 1 (migrations 202612190003 and 0005) */
  /** GET: the rides, my kelompok's slots and photos. */
  wahana: `${MAIN_WAM_API}/wahana`,
  /** POST: take a slot on a ride for 45 minutes → the screen again. */
  wahanaSlot: (rideId: string) => `${MAIN_WAM_API}/wahana/${enc(rideId)}/slot`,
  /** POST {size, riderId?}: an upload address for a ride photo. */
  wahanaPhotoStart: (rideId: string) => `${MAIN_WAM_API}/wahana/${enc(rideId)}/foto/unggah`,
  /** POST {key, token, size, riderId?}: the photo is uploaded; keep it for review → the screen again. */
  wahanaPhotoConfirm: (rideId: string) => `${MAIN_WAM_API}/wahana/${enc(rideId)}/foto/simpan`,
  /** GET: rides and photos waiting; POST {action: "tinjau" | "aktif", …}: review a photo or switch a ride (panitia). */
  wahanaControl: `${MAIN_WAM_API}/kelola/wahana`,

  /* Wahana di luar daftar (migration 202612290040); venue: bns or jtp1 */
  /** GET: my kelompok's photos of rides outside the app's list. */
  freePhotos: (venue: string) => `${MAIN_WAM_API}/foto-bebas/${enc(venue)}`,
  /** POST {name, size}: an upload address for one. */
  freePhotoStart: (venue: string) => `${MAIN_WAM_API}/foto-bebas/${enc(venue)}/unggah`,
  /** POST {name, size, key, token}: the photo is uploaded; keep it for review → my kelompok's photos again. */
  freePhotoConfirm: (venue: string) => `${MAIN_WAM_API}/foto-bebas/${enc(venue)}/kirim`,
  /** GET: the ones waiting; POST {id, status, note?}: decide on one (panitia). */
  freeReview: (venue: string) => `${MAIN_WAM_API}/kelola/foto-bebas/${enc(venue)}`,

  /** GET: my kelompok's worksheet of The Pasar Loop; PUT {question, text, seen}: one answer. */
  pasar: `${MAIN_WAM_API}/pasar`,
  /** AI Lab. GET: my kelompok's files; POST {name, size}: an upload address; PUT {name, size, key, token}: it is uploaded, list it; DELETE {id}. */
  aiLab: `${MAIN_WAM_API}/ai-lab`,
  /** GET: one of my kelompok's files (a short-lived address of the private storage). */
  aiLabFile: (id: string) => `${MAIN_WAM_API}/ai-lab/berkas/${enc(id)}`,

  /* Gelanggang Nusantara (WAM Olympics) and Nilai manual */
  /** GET: the medal table and who won each sport, for everyone signed in. */
  olympicsResults: `${MAIN_WAM_API}/olympics`,
  /** GET: the juara of each sport; PUT {sportId, winners}: those of one sport (Navigator WAM and Panitia WAM). */
  olympics: `${MAIN_WAM_API}/kelola/olympics`,
  /** PUT {points, sports}: the points of juara umum 1 to 3 and the sports (Panitia WAM). */
  olympicsSetup: `${MAIN_WAM_API}/kelola/olympics/atur`,
  /** PUT {sportId, pools}: who is in which pool (Navigator WAM and Panitia WAM). */
  sportPools: `${MAIN_WAM_API}/kelola/olympics/pool`,
  /** PUT: the score and the clock of one match → that match as saved (Navigator WAM and Panitia WAM). */
  sportBout: `${MAIN_WAM_API}/kelola/olympics/skor`,
  /** PUT {key, values}: points typed per kelompok, {} takes them away (Panitia WAM). */
  manualPoints: `${MAIN_WAM_API}/kelola/nilai`,

  /* D · modul */
  /** POST: check in with a session's QR token (A01 → A02/A03/A04). */
  checkIn: (token: string) => `${MAIN_WAM_API}/absen/${enc(token)}`,
  /** GET: a session's QR as a PDF to print; POST: a new QR (the printed one stops working). Panitia. */
  sessionQr: (sessionId: string) => `${MAIN_WAM_API}/kelola/qr/${enc(sessionId)}`,
  /** GET: the Silent Meeting open now (or of ?sesi=), with its state; POST {questionId}: record that I opened the form (an opener, kept apart from what is sent). */
  silent: `${MAIN_WAM_API}/silent-meeting`,
  /** POST {questionId, topic, body}: one anonymous feedback (T01). */
  silentFeedback: `${MAIN_WAM_API}/silent-meeting/masukan`,
  /** PUT {own, bottles, laptopHours, phoneCharges}: the person's own part of Jejak karbon (E01), as Pra WAM's calculator. */
  carbon: `${MAIN_WAM_API}/karbon`,
  /** Navigator WAM: GET/PUT {body} the Navigator's own note on one session (only they see it). */
  navigatorNote: (sessionId: string) => `${MAIN_WAM_API}/navigator/catatan/${enc(sessionId)}`,
  /** Navigator WAM: GET who has not filled Jejak karbon; POST {employeeId, answer} fills it for them (never over an entry). */
  navigatorCarbon: `${MAIN_WAM_API}/navigator/karbon`,
  /** POST {action: "buka" | "tutup"}: panitia opens it early or closes it for good (K02 row); once closed it never opens again. */
  silentControl: (questionId: string) => `${MAIN_WAM_API}/silent-meeting/${enc(questionId)}/kontrol`,
  /** GET: categories, nominees, my votes (and for BOD the counts). */
  awards: `${MAIN_WAM_API}/awarding`,
  /** PUT {nomineeId}: my vote in one category (changeable until it closes). */
  vote: (categoryId: string) => `${MAIN_WAM_API}/awarding/${enc(categoryId)}/suara`,
  /** POST {nomineeId}: a BOD approves the winner. */
  approveAward: (categoryId: string) => `${MAIN_WAM_API}/awarding/${enc(categoryId)}/setujui`,
  /* F · kuis */
  /** GET ?v=: the game as this phone sees it (v = the version it has: unchanged answers "same"); POST {runId}: join. */
  quiz: (quizId: string, version?: string) => `${MAIN_WAM_API}/kuis/${enc(quizId)}${mwQuery({ v: version })}`,
  /** POST {runId, index, choice, tapAt}: an answer (one per question). */
  quizAnswer: (quizId: string) => `${MAIN_WAM_API}/kuis/${enc(quizId)}/jawab`,
  /** GET: the MC's view; POST {runId, rev, action}: Lanjut, Jeda, Lanjutkan, Batalkan soal, Papan skor sekarang. */
  quizControl: (quizId: string) => `${MAIN_WAM_API}/kuis/${enc(quizId)}/kendali`,
  /** Karaoke Night. GET: battles, live state, vote counts, my scores; POST {battleId, team, vocal, stage, teamwork}: my scores for the kelompok on stage. */
  karaoke: `${MAIN_WAM_API}/karaoke`,
  /** Karaoke Night, panitia. GET: the ruang kontrol; POST {action, ...}: one step (vote, finish, next, pause, screen, shuffle, battle_save, battle_delete). */
  karaokeControl: `${MAIN_WAM_API}/kelola/karaoke`,
  /** GET: my points, my place and the missions with my state (module misi; BOD 404). */
  missions: `${MAIN_WAM_API}/misi`,
  /** GET: the Peringkat (name, department, points; never an id). */
  leaderboard: `${MAIN_WAM_API}/misi/peringkat`,
  /** POST {position}: is this position inside the mission's area? Nothing is saved. */
  missionCheck: (id: string) => `${MAIN_WAM_API}/misi/${enc(id)}/cek`,
  /** POST {position}: check in to a check-in mission (judged on the server). */
  missionCheckIn: (id: string) => `${MAIN_WAM_API}/misi/${enc(id)}/checkin`,
  /** POST {clientId, position, sizes}: upload addresses for a photo mission (two JPEGs) and a token. */
  missionPhotoStart: (id: string) => `${MAIN_WAM_API}/misi/${enc(id)}/foto/unggah`,
  /** POST {…the same, token}: the files are in storage; check them, the position, and keep the proof. */
  missionPhotoConfirm: (id: string) => `${MAIN_WAM_API}/misi/${enc(id)}/foto/simpan`,
  /** DELETE: lift my own tag off a mission photo (the Momen photo's id). */
  missionUntag: (photoId: string) => `${MAIN_WAM_API}/misi/tag/${enc(photoId)}`,
  /* Guess the Spot */
  /** GET: the sessions, levels and my tries; POST {action: "mulai" | "tebak", sessionId, level, guess?}: start a level, then the one guess (points on the server). */
  gts: `${MAIN_WAM_API}/gts`,
  /** GET: sessions with slots and each kelompok's progress; PUT {id, action: "buka" | "tambah" | "tutup"} (panitia). */
  gtsControl: `${MAIN_WAM_API}/kelola/gts`,
  /* Night Bingo */
  /** GET: my kelompok's Bingo board. */
  bingo: `${MAIN_WAM_API}/bingo`,
  /** POST {cellId, size}: where to upload a Bingo photo, and a token (members only; 409 when sah, waiting or out of tries). */
  bingoPhotoStart: `${MAIN_WAM_API}/bingo/foto/unggah`,
  /** POST {cellId, size, key, token}: the photo is in storage; check it, save it, let the AI look. */
  bingoPhotoConfirm: `${MAIN_WAM_API}/bingo/foto/kirim`,
  /** GET: the panitia's Bingo queue and approved photos (kelola). POST {action: buka | tutup}: opens or closes the game. */
  bingoReview: `${MAIN_WAM_API}/kelola/bingo`,
  /** POST {action: "sah" | "ulangi" | "batal", reason?}: a panitia's decision on one photo. */
  bingoReviewAction: (id: string) => `${MAIN_WAM_API}/kelola/bingo/${enc(id)}`,
  /** GET (panitia): every kelompok's result in one game. POST {action: umumkan | tarik}: tell the TV and the phones, or take it back. */
  recap: (game: string) => `${MAIN_WAM_API}/kelola/rekap/${enc(game)}`,
  /** GET: one Bingo photo for the panitia (short-lived signed address). */
  bingoReviewPhoto: (id: string) => `${MAIN_WAM_API}/kelola/bingo/${enc(id)}/foto`,
  /** GET (panitia): the mission photos waiting for a decision. */
  missionQueue: `${MAIN_WAM_API}/kelola/misi`,
  /** POST {status, note} (panitia): approve or reject one; answers the queue that is left. */
  missionDecision: (completionId: string) => `${MAIN_WAM_API}/kelola/misi/${enc(completionId)}`,
  /** GET (panitia): one mission photo, a short-lived address. */
  missionProofPhoto: (completionId: string) => `${MAIN_WAM_API}/kelola/misi/${enc(completionId)}/foto`,
  /** GET ?v=: Wrapped's closing BOD video (video) or its cover (poster), a redirect to storage; whom Main WAM is on for, and Admin WAM. ?slot=undangan: the Undangan Awarding Night's. */
  wrappedVideo: (part: "video" | "poster", version?: string, slot: "wrapped" | "undangan" = "wrapped") => `${MAIN_WAM_API}/kiriman/video/${enc(part)}${mwQuery({ slot: slot === "wrapped" ? undefined : slot, v: version })}`,
};

/**
 * Admin WAM 2026 (20 Nov 2026, KONTRAK §15): the admin of the WAM event itself, its own door apart from
 * Admin Pra WAM (/admin/wam): Ringkasan, Pengaturan (fondasi), Panitia WAM, Isi acara (E), Modul acara (D, F).
 * Its old address /admin/wam/main/** redirects here (next.config.ts).
 */
const MAIN_WAM_ADMIN = "/admin/wam2026";
export const mainWamAdminPath = {
  /** Ringkasan: where Main WAM stands, and a way into every part. */
  home: MAIN_WAM_ADMIN,
  /** Pemantau (31 Dec 2026): everyone's points and everything people sent, as tables. */
  monitor: `${MAIN_WAM_ADMIN}/pemantau`,
  /** The WAM event's committee (pw_event_staff), apart from Pra WAM's. */
  committee: `${MAIN_WAM_ADMIN}/panitia`,
  /** Mode acara, penguji, modul on/off, tema (fondasi). */
  settings: `${MAIN_WAM_ADMIN}/pengaturan`,
  /* E · isi acara */
  rundown: `${MAIN_WAM_ADMIN}/rundown`,
  rooms: `${MAIN_WAM_ADMIN}/kamar`,
  travel: `${MAIN_WAM_ADMIN}/perjalanan`,
  guides: `${MAIN_WAM_ADMIN}/panduan`,
  /** Hotel, alamat, check-in/out, kontak panitia, tagihan hotel (Jejak karbon). */
  eventInfo: `${MAIN_WAM_ADMIN}/info-acara`,
  /* D · modul acara */
  awards: `${MAIN_WAM_ADMIN}/awarding`,
  silent: `${MAIN_WAM_ADMIN}/silent-meeting`,
  /* F · kuis */
  /** The quizzes: make one, its games' results. */
  quizzes: `${MAIN_WAM_ADMIN}/kuis`,
  /** One quiz: questions, pengendali, the big screen's link, games, results with names. */
  quiz: (id: string) => `${MAIN_WAM_ADMIN}/kuis/${enc(id)}`,
  /** Misi: missions, completions and their proofs, manual points, the Peringkat. */
  missions: `${MAIN_WAM_ADMIN}/misi`,
  /** Fotografer: outside photographers, their upload links, albums and photos. */
  photographers: `${MAIN_WAM_ADMIN}/fotografer`,
  /** One photographer: link, albums, a grid of their photos to hide or delete. */
  photographer: (id: string) => `${MAIN_WAM_ADMIN}/fotografer/${enc(id)}`,
  /** Peta sekitar hotel: the places of the 3 km map, the event's centre point, and where the data comes from. */
  map: `${MAIN_WAM_ADMIN}/peta`,
  /** Kelompok (KONTRAK 49): 6 kelompok, nama, koordinator, dan pemindahan peserta. */
  groups: `${MAIN_WAM_ADMIN}/kelompok`,
  /** Game dan WLM: CRUD GTS, Karaoke, Bingo, Wahana JTP1, Vote, Kuis (cadangan), WLM. */
  game: `${MAIN_WAM_ADMIN}/game`,
  /** Peserta & MBTI: data peserta, tipe MBTI, dan jawaban kuesioner Pra WAM. */
  participants: `${MAIN_WAM_ADMIN}/peserta`,
  /** Verifikasi AI: status kunci Super Admin dan System Prompt untuk Misi, Bingo, Wahana. */
  ai: `${MAIN_WAM_ADMIN}/ai`,
  /** Moderasi & Acara: moderasi Momen/komentar, ranking/Award Night, Kru Intern. */
  operations: `${MAIN_WAM_ADMIN}/operasi`,
  /** Kiriman spesial (23 Dec 2026): Undangan Award Night and WAM Wrapped, sent as a notification with a Beranda card. */
  specials: `${MAIN_WAM_ADMIN}/kiriman`,
  /** Meja Award Night (24 Dec 2026): round tables, who sits where, moves, and Bagikan otomatis. */
  awardTables: `${MAIN_WAM_ADMIN}/meja-award-night`,
  /** Tempat dan hotel (31 Dec 2026): the venues' texts and photos in Agenda and Sekitar hotel, and the hotel's own page. */
  venues: `${MAIN_WAM_ADMIN}/tempat`,
  /** Menu makan (28 Dec 2026): show or hide the meal vote, until when, and who picked what. */
  meals: `${MAIN_WAM_ADMIN}/makan`,
  /** AI Lab (30 Dec 2026): the files each kelompok handed in, and when uploads open and close. */
  aiLab: `${MAIN_WAM_ADMIN}/ai-lab`,
  /** Jejak karbon: total acara, tiap perjalanan, partisipasi peserta (jumlah saja), dan faktor emisi. */
  carbon: `${MAIN_WAM_ADMIN}/jejak-karbon`,
};
const MAIN_WAM_ADMIN_API = "/api/admin/wam2026";
export const mainWamAdminApi = {
  /* fondasi */
  /** GET: Panitia WAM; POST {employeeId, seksi}: add one (or change their seksi). */
  committee: `${MAIN_WAM_ADMIN_API}/panitia`,
  /** PATCH {seksi}; DELETE: one person of Panitia WAM. */
  committeeMember: (employeeId: string) => `${MAIN_WAM_ADMIN_API}/panitia/${enc(employeeId)}`,
  /** PUT {mode?, modules?, moduleConfig?, theme?}: Pengaturan. */
  settings: `${MAIN_WAM_ADMIN_API}/pengaturan`,
  /** POST {employeeId}: add a penguji. */
  testers: `${MAIN_WAM_ADMIN_API}/penguji`,
  /** DELETE: remove one penguji. */
  tester: (employeeId: string) => `${MAIN_WAM_ADMIN_API}/penguji/${enc(employeeId)}`,
  /** GET: what Reset hasil uji would clear; POST: clear it (mode uji only). */
  testReset: `${MAIN_WAM_ADMIN_API}/reset-uji`,
  /** GET: Pemantau's two tables. POST {key, action, from}: hide one post or comment, or show it again. */
  monitor: `${MAIN_WAM_ADMIN_API}/pemantau`,
  /** POST {key, as: "wajar" | "spam" | "ai"}: what a post is, and with that whether it earns points. */
  monitorJudge: `${MAIN_WAM_ADMIN_API}/pemantau/nilai`,
  /** GET: every point of one person. */
  monitorPerson: (employeeId: string) => `${MAIN_WAM_ADMIN_API}/pemantau/orang/${enc(employeeId)}`,
  /** GET: small pictures of the rows on screen, by their keys ("foto:<id>"). */
  monitorThumbs: (...keys: string[]) => `${MAIN_WAM_ADMIN_API}/pemantau/foto?${keys.map(key => `item=${enc(key)}`).join("&")}`,
  /** GET: one picture in full (a redirect to storage). */
  monitorPhoto: (key: string) => `${MAIN_WAM_ADMIN_API}/pemantau/foto/${enc(key)}`,
  /** POST {slot, mime, size}: an upload address for one KV image. */
  themeImageStart: `${MAIN_WAM_ADMIN_API}/tema/unggah`,
  /** POST {slot, key, token, mime, size}: the image is uploaded; check it and use it. */
  themeImageConfirm: `${MAIN_WAM_ADMIN_API}/tema/simpan`,
  /** DELETE: empty one KV slot. */
  themeImage: (slot: string) => `${MAIN_WAM_ADMIN_API}/tema/${enc(slot)}`,
  /* E · isi acara */
  sessions: `${MAIN_WAM_ADMIN_API}/sesi`,
  session: (id: string) => `${MAIN_WAM_ADMIN_API}/sesi/${enc(id)}`,
  /** PUT {items}: an agenda's checklist (the list replaces the old one). */
  sessionChecklist: (id: string) => `${MAIN_WAM_ADMIN_API}/sesi/${enc(id)}/ceklis`,
  /** POST {mime, size}: an upload address for one checklist photo. */
  checklistPhotoStart: `${MAIN_WAM_ADMIN_API}/ceklis/unggah`,
  /** POST {key, token, mime, size}: the photo is uploaded; check it. */
  checklistPhotoConfirm: `${MAIN_WAM_ADMIN_API}/ceklis/simpan`,
  /** GET: a checklist item's photo, for the admin (a redirect to storage). */
  checklistPhoto: (itemId: string, version?: string) => `${MAIN_WAM_ADMIN_API}/ceklis/foto/${enc(itemId)}${mwQuery({ v: version })}`,
  /** GET: the kelompok; POST {action: "tambah" | "impor"}. */
  groups: `${MAIN_WAM_ADMIN_API}/kelompok`,
  /** PUT {number, name}: rename or renumber; DELETE. */
  group: (id: string) => `${MAIN_WAM_ADMIN_API}/kelompok/${enc(id)}`,
  groupMembers: (id: string) => `${MAIN_WAM_ADMIN_API}/kelompok/${enc(id)}/anggota`,
  /** POST {moves: [{employeeId, toGroupId}]}: people move between kelompok, all or nothing (KONTRAK 49). */
  groupMove: `${MAIN_WAM_ADMIN_API}/kelompok/pindah`,
  /** PUT {employeeId | null}: who leads one kelompok. */
  groupCoordinator: (id: string) => `${MAIN_WAM_ADMIN_API}/kelompok/${enc(id)}/koordinator`,
  /** GET: a kelompok's photo (redirect); PUT {key, token, size}: set it (no count); PATCH {reset: true}: members' count back to 0; DELETE: remove it. */
  groupPhoto: (id: string, version?: string) => `${MAIN_WAM_ADMIN_API}/kelompok/${enc(id)}/foto${mwQuery({ v: version })}`,
  /** POST {size}: an upload address for a kelompok's photo (admin). */
  groupPhotoStart: (id: string) => `${MAIN_WAM_ADMIN_API}/kelompok/${enc(id)}/foto/unggah`,
  activityGroups: `${MAIN_WAM_ADMIN_API}/kelompok-kegiatan`,
  activityGroup: (id: string) => `${MAIN_WAM_ADMIN_API}/kelompok-kegiatan/${enc(id)}`,
  /** PUT {shared}: gives participants their room numbers at check-in, or takes them back (Admin → Kamar). */
  roomNumbers: `${MAIN_WAM_ADMIN_API}/kamar/nomor`,
  /** PUT {floor, note}: a room of HR's pairing (Kuesioner → Kamar). */
  roomDetail: (roomId: string) => `${MAIN_WAM_ADMIN_API}/kamar/${enc(roomId)}`,
  trips: `${MAIN_WAM_ADMIN_API}/perjalanan`,
  trip: (id: string) => `${MAIN_WAM_ADMIN_API}/perjalanan/${enc(id)}`,
  tripSeats: (id: string) => `${MAIN_WAM_ADMIN_API}/perjalanan/${enc(id)}/kursi`,
  guides: `${MAIN_WAM_ADMIN_API}/panduan`,
  guide: (id: string) => `${MAIN_WAM_ADMIN_API}/panduan/${enc(id)}`,
  guideFileStart: `${MAIN_WAM_ADMIN_API}/panduan/unggah`,
  guideFileConfirm: `${MAIN_WAM_ADMIN_API}/panduan/simpan`,
  /** PUT {name, venue, hotel, checkInAt, checkOutAt, contacts, groupsPublished, carbon}: the event's facts (E). */
  eventInfo: `${MAIN_WAM_ADMIN_API}/info-acara`,
  /* D · modul acara */
  awardCategories: `${MAIN_WAM_ADMIN_API}/awarding`,
  awardCategory: (id: string) => `${MAIN_WAM_ADMIN_API}/awarding/${enc(id)}`,
  awardNominees: (id: string) => `${MAIN_WAM_ADMIN_API}/awarding/${enc(id)}/nominasi`,
  awardApprove: (id: string) => `${MAIN_WAM_ADMIN_API}/awarding/${enc(id)}/setujui`,
  silentQuestions: `${MAIN_WAM_ADMIN_API}/silent-meeting`,
  silentQuestion: (id: string) => `${MAIN_WAM_ADMIN_API}/silent-meeting/${enc(id)}`,
  /* F · kuis */
  /** GET: the quizzes; POST {title}: a new one. */
  quizzes: `${MAIN_WAM_ADMIN_API}/kuis`,
  /** GET: one quiz with its questions, pengendali, games; PATCH {title}; DELETE. */
  quiz: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}`,
  /** POST {level, body, options, correct}: a question. */
  quizQuestions: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/soal`,
  /** PATCH (the same), DELETE: one question. */
  quizQuestion: (id: string, questionId: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/soal/${enc(questionId)}`,
  /** POST {direction: naik|turun}: move a question within its level. */
  quizQuestionMove: (id: string, questionId: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/soal/${enc(questionId)}/pindah`,
  /** POST {employeeId}: a pengendali. */
  quizHosts: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/pengendali`,
  /** DELETE: one pengendali. */
  quizHost: (id: string, employeeId: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/pengendali/${enc(employeeId)}`,
  /** GET: the agenda item the quiz is tied to and the agenda to choose from; PUT {sessionId|null}. */
  quizAgenda: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/agenda`,
  /** POST: a new big-screen link (shown once; the old one stops working). */
  quizScreen: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/layar`,
  /** POST: a new game (the one not over ends; its results stay). */
  quizRuns: (id: string) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/permainan`,
  /** GET: a game's results with names (for the prizes); `unduh` = the Excel file. */
  quizResults: (id: string, runId: string, download = false) => `${MAIN_WAM_ADMIN_API}/kuis/${enc(id)}/hasil${mwQuery({ permainan: runId, unduh: download ? "1" : undefined })}`,
  /* Misi */
  /** GET: everything the Misi page needs; POST: a new mission. */
  missions: `${MAIN_WAM_ADMIN_API}/misi`,
  /** PATCH: change a mission; DELETE: a mission with no completion. */
  mission: (id: string) => `${MAIN_WAM_ADMIN_API}/misi/${enc(id)}`,
  /** PUT {defaultRadiusM, maxAccuracyM, leaderboardOpen}: the settings. */
  missionSettings: `${MAIN_WAM_ADMIN_API}/misi/pengaturan`,
  /** POST {employeeId, note}: record that a person did a mission (sesi, or a proof by hand). */
  missionGrant: (id: string) => `${MAIN_WAM_ADMIN_API}/misi/${enc(id)}/catat`,
  /** PATCH {status, note}: approve or reject a proof; DELETE: take a completion back. */
  missionCompletion: (id: string) => `${MAIN_WAM_ADMIN_API}/misi/penyelesaian/${enc(id)}`,
  /** GET: a proof photo (redirect to storage). */
  missionProof: (id: string) => `${MAIN_WAM_ADMIN_API}/misi/penyelesaian/${enc(id)}/foto`,
  /** GET: the proofs waiting for a person (Tinjauan); the decision is PATCH on missionCompletion. */
  missionReview: `${MAIN_WAM_ADMIN_API}/misi/tinjauan`,
  /** POST {employeeId, points, note}: points by hand. */
  missionPoints: `${MAIN_WAM_ADMIN_API}/misi/poin`,
  /** DELETE: take a manual entry back. */
  missionPoint: (id: string) => `${MAIN_WAM_ADMIN_API}/misi/poin/${enc(id)}`,
  /* Fotografer */
  /** GET: the photographers with their albums and counts; POST {name, studio?, expiresAt?}: a new one (the link comes back once). */
  photographers: `${MAIN_WAM_ADMIN_API}/fotografer`,
  /** PATCH {name, studio?, expiresAt?}: change one; DELETE: remove one with no photo left. */
  photographer: (id: string) => `${MAIN_WAM_ADMIN_API}/fotografer/${enc(id)}`,
  /** POST {expiresAt?}: a new link (the old one stops; the new one comes back once); DELETE: revoke the link. */
  photographerLink: (id: string) => `${MAIN_WAM_ADMIN_API}/fotografer/${enc(id)}/tautan`,
  /** GET ?album=<album id>&sebelum=<cursor>: a page of the photographer's photos, hidden ones marked. */
  photographerPhotos: (id: string, filter: { album?: string; before?: string } = {}) => `${MAIN_WAM_ADMIN_API}/fotografer/${enc(id)}/foto${mwQuery({ album: filter.album, sebelum: filter.before })}`,
  /** PATCH {hidden}: hide or show one photo; DELETE: delete it (its files go too). */
  photographerPhoto: (photoId: string) => `${MAIN_WAM_ADMIN_API}/fotografer/foto/${enc(photoId)}`,
  /** GET: a photo's file (redirect to storage) for the admin. */
  photographerPhotoFile: (photoId: string, size: "kecil" | "sedang" | "besar" = "sedang") => `${MAIN_WAM_ADMIN_API}/fotografer/foto/${enc(photoId)}/berkas${mwQuery({ ukuran: size })}`,
  /** PATCH {hidden}: hide or show an album; DELETE: delete the album with its photos. */
  photographerAlbum: (albumId: string) => `${MAIN_WAM_ADMIN_API}/fotografer/album/${enc(albumId)}`,
  /* Peta sekitar hotel */
  /** GET: the places, the centre point and the data sources; POST {name, category, lat, lng, address?, phone?, hours?, note?}: a new place (refused beyond 3 km from the centre). */
  mapPlaces: `${MAIN_WAM_ADMIN_API}/peta`,
  /** PATCH {name?, category?, lat?, lng?, address?, phone?, hours?, note?, active?}: change one place, or show/hide it. */
  mapPlace: (id: string) => `${MAIN_WAM_ADMIN_API}/peta/${enc(id)}`,
  /** PUT {name, lat, lng}: replace the centre point (the hotel). */
  mapCenter: `${MAIN_WAM_ADMIN_API}/peta/pusat`,
  /* Game CRUD, Peserta & MBTI, Verifikasi AI, Moderasi & Acara */
  game: `${MAIN_WAM_ADMIN_API}/game`,
  /** PUT {game, choice} → {locks}: Kunci game from Admin. */
  gameLocks: `${MAIN_WAM_ADMIN_API}/game/kunci`,
  /** POST (multipart: id, clue, file): the photo of one clue in Guess the Person. */
  gameClue: `${MAIN_WAM_ADMIN_API}/game/clue`,
  participants: `${MAIN_WAM_ADMIN_API}/peserta`,
  ai: `${MAIN_WAM_ADMIN_API}/ai`,
  aiTest: `${MAIN_WAM_ADMIN_API}/ai/uji`,
  operations: `${MAIN_WAM_ADMIN_API}/operasi`,
  /** GET: the score lock, the ranking and Award Night's screen; PUT {action kunci|buka|layar, scene?}. */
  award: `${MAIN_WAM_ADMIN_API}/award-night`,
  /** GET: both kiriman; POST {action simpan|kirim|uji|ingatkan, kind}. */
  specials: `${MAIN_WAM_ADMIN_API}/kiriman`,
  /** GET: Meja Award Night; POST {action tambah-meja|ubah-meja|hapus-meja|pindah|lepas|bagikan}. */
  awardTables: `${MAIN_WAM_ADMIN_API}/meja-award-night`,
  /** POST {venue} → the board: a new venue, hidden unless `published`. */
  venues: `${MAIN_WAM_ADMIN_API}/tempat`,
  /** PUT {version, venue} → the board: one venue's texts, photos, sections and whether it shows. */
  venue: (id: string) => `${MAIN_WAM_ADMIN_API}/tempat/${enc(id)}`,
  /** POST form {file} → {key, src, width, height}: a photo for a venue. */
  venuePhoto: `${MAIN_WAM_ADMIN_API}/tempat/foto`,
  /** PATCH {active?, closesAt?} → the board: show or hide the meal vote, or change until when it is open. */
  meals: `${MAIN_WAM_ADMIN_API}/makan`,
  /** AI Lab. GET: the files of every kelompok; PATCH {open, close} | {now: "buka"|"tutup"}: when uploads are open. */
  aiLab: `${MAIN_WAM_ADMIN_API}/ai-lab`,
  /** GET: one file of a kelompok, saved under its number. */
  aiLabFile: (groupId: string, id: string) => `${MAIN_WAM_ADMIN_API}/ai-lab/berkas?kelompok=${enc(groupId)}&id=${enc(id)}`,
  /** PUT {meal, version, accept?} → {saved, board} or {saved: false, affected}: one meal's place, hours, questions and dishes. */
  mealsMenu: `${MAIN_WAM_ADMIN_API}/makan/menu`,
  /** POST form {file} → {image}: a photo for a dish. */
  mealsPhoto: `${MAIN_WAM_ADMIN_API}/makan/foto`,
  /** GET: one row per peserta with their meals, as a .csv. */
  mealsExport: `${MAIN_WAM_ADMIN_API}/makan/unduh`,
  /** POST {part: video|poster, mime, size, name}: an upload address for Wrapped's closing BOD video or its cover. */
  wrappedVideoStart: `${MAIN_WAM_ADMIN_API}/kiriman/video/unggah`,
  /** POST {part, mime, size, name, key, token}: the file is uploaded; check it and use it. */
  wrappedVideoConfirm: `${MAIN_WAM_ADMIN_API}/kiriman/video/simpan`,
  /** DELETE: remove the video (with its cover) or only the cover. */
  wrappedVideoPart: (part: "video" | "poster", slot: "wrapped" | "undangan" = "wrapped") => `${MAIN_WAM_ADMIN_API}/kiriman/video/${enc(part)}${mwQuery({ slot: slot === "wrapped" ? undefined : slot })}`,
};

/**
 * Kuis live's big screen (projector/LED): /kuis/{key}, no sign-in, as an office TV opens /tv/{key}. The key
 * in the address is the secret (kuis_ + 32 random bytes; only its sha256 is kept); it answers only while
 * the module is on. Its feed: GET /api/kuis/{key}.
 */
export const kuisScreenPath = (key: string) => `/kuis/${enc(key)}`;
export const kuisScreenApi = (key: string) => `/api/kuis/${enc(key)}`;

/**
 * Layar TV of the five games: /layar/{key}/{game}, opened on a TV without a sign-in. The key is made by the server
 * (src/lib/server/main-wam/layar.ts); Admin WAM 2026, Game dan WLM, shows the links and can replace them all.
 */
export const layarPath = (key: string, game: string) => `/layar/${enc(key)}/${enc(game)}`;
export const layarApi = (key: string, game: string) => `/api/layar/${enc(key)}/${enc(game)}`;
/** GET: a kelompok's photo for a big screen (the same key), a redirect to storage; `v` changes with the photo. */
export const layarTeamPhotoApi = (key: string, number: number, version: string) => `/api/layar/${enc(key)}/tim/${number}${mwQuery({ v: version })}`;
/** GET: the profile photo of someone who voted, for the Karaoke stage screen (the same key), a redirect to storage. */
export const layarVoterPhotoApi = (key: string, employeeId: string, version?: string) => `/api/layar/${enc(key)}/orang/${enc(employeeId)}${mwQuery({ v: version })}`;

/**
 * The photographer portal (keputusan 43): /wam2026/fotografer/{link}, no sign-in, for photographers from outside. The link
 * (fg_ + 43 random characters) is the secret; only its sha256 is kept. A rewrite in next.config.ts serves it from the
 * page at /fotografer/{link}, outside the Main WAM gate and its frame; its own API is under /api/fotografer/{link}.
 */
export const photographerPortalPath = (link: string) => `/wam2026/fotografer/${enc(link)}`;
const PORTAL_API = (link: string) => `/api/fotografer/${enc(link)}`;
export const photographerPortalApi = {
  /** GET ?album=<key>&sebelum=<cursor>: the photographer's own photos (newest capture first), with their total. */
  photos: (link: string, filter: { album?: string; before?: string } = {}) => `${PORTAL_API(link)}/foto${mwQuery({ album: filter.album, sebelum: filter.before })}`,
  /** DELETE: one of their own photos. */
  photo: (link: string, id: string) => `${PORTAL_API(link)}/foto/${enc(id)}`,
  /** POST {clientId, albumKey, takenAt, width, height, size, midSize, thumbSize}: three upload addresses and a token, or the photo already kept. */
  start: (link: string) => `${PORTAL_API(link)}/unggah`,
  /** POST {…the same, token}: the three files arrived; check and keep them. */
  confirm: (link: string) => `${PORTAL_API(link)}/simpan`,
};

/*
 * Booking Ruangan (10 Nov 2026): the office's own booking app, outside WAM, replacing
 * booking.werkudaragroup.com. Rooms first; cars, Zoom and activities come later. It signs in with
 * the WAM account (praWamPath.login) and shares WAM's rooms and bookings (pw_*), so a room is never
 * taken twice. The administration staff (role "ga") manage it under /booking/kelola.
 */
export const BOOKING_PATH = "/booking";
const BOOKING_API = "/api/booking";
const query = (values: Record<string, string | undefined>) => {
  const search = new URLSearchParams(Object.entries(values).filter((entry): entry is [string, string] => !!entry[1])).toString();
  return search ? `?${search}` : "";
};
export const bookingPath = {
  /** Beranda: what can be booked, and the person's next bookings. */
  home: BOOKING_PATH,
  /**
   * Masuk (11 Nov 2026): Booking Ruangan's own sign-in page, with the same employee account as WAM
   * (one email, one password) but none of WAM's look or name. `next` is where to go afterwards.
   */
  login: (next?: string) => `${BOOKING_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
  /** Lupa password: a request to reset the account to the first password (the same requests as WAM's). */
  forgot: `${BOOKING_PATH}/lupa-password`,
  /** Right after signing in with the first password: pick a new one, or skip for now. */
  newPassword: (next?: string) => `${BOOKING_PATH}/password-baru${next ? `?next=${enc(next)}` : ""}`,
  /**
   * Timeline (30 Des 2026, was Ruangan): the calendar and every room on the day picked. `new` opens
   * the form (with a room), `edit` opens it on one of the person's own bookings.
   */
  rooms: (options: { date?: string; new?: string; edit?: string } = {}) => `${BOOKING_PATH}/ruangan${query(options)}`,
  /** Agenda (Booking saya): made by or inviting the person, from today on. */
  mine: `${BOOKING_PATH}/saya`,
  /** Agenda with one booking open. */
  booking: (id: string) => `${BOOKING_PATH}/saya${query({ booking: id })}`,
  /**
   * Kelola (administration staff), Ringkasan dan jadwal: the numbers and every room's day, any day;
   * tap an empty half hour to book for someone (`edit` opens a booking to change for its booker).
   */
  manage: (date?: string, edit?: string) => `${BOOKING_PATH}/kelola${query({ date, edit })}`,
  /** Kelola → Semua booking: from `dari` to `sampai`, searched by `q`, one room (`ruang`), `untuk` internal or eksternal. */
  manageBookings: (filters: { dari?: string; sampai?: string; q?: string; ruang?: string; untuk?: string } = {}) => `${BOOKING_PATH}/kelola/booking${query(filters)}`,
  /** Kelola → Ruangan: add rooms, change capacity, facilities, departments, bookable. */
  manageRooms: `${BOOKING_PATH}/kelola/ruangan`,
  /** Kelola → Akses: who is Admin Booking. */
  manageAccess: `${BOOKING_PATH}/kelola/akses`,
  manifest: `${BOOKING_PATH}/manifest.webmanifest`,
  /** An app icon of public/booking, e.g. "icon-192.png". */
  icon: (name: string) => `${BOOKING_PATH}/${encodeURIComponent(name)}`,
  opengraph: `${BOOKING_PATH}/opengraph-image`,
};
export const bookingApi = {
  /** POST: a new booking (`forId`: for someone, administration staff only); with an id, PATCH changes it and DELETE {reason} cancels it. */
  bookings: (id?: string) => `${BOOKING_API}/bookings${id ? `/${id}` : ""}`,
  /** GET: one day's rooms and bookings. */
  day: (date: string) => `${BOOKING_API}/bookings${query({ date })}`,
  /** GET: everything the booking form starts with, for a day (and room), or for a booking to change. */
  form: (ask: { date?: string; room?: string; edit?: string } = {}) => `${BOOKING_API}/form${query(ask)}`,
  /** Kelola: POST {name, capacity} adds a room; with an id, PATCH saves it. */
  rooms: (id?: string) => `${BOOKING_API}/kelola/rooms${id ? `/${id}` : ""}`,
  /** Kelola → Semua booking: GET its filtered list as .xlsx (administration staff only). */
  manageExport: (filters: { dari?: string; sampai?: string; q?: string; ruang?: string; untuk?: string } = {}) => `${BOOKING_API}/kelola/export${query(filters)}`,
  /** Kelola: PUT {on} gives or takes one person's Admin Booking. */
  access: (employeeId: string) => `${BOOKING_API}/kelola/access/${employeeId}`,
};

/*
 * WG People (/hr, 20 Nov 2026): the employees' own HR app, apart from WAM. Absensi first (masuk
 * and pulang with the face and the office point); cuti, lembur DW and more to come. It signs in
 * with the same employee account as WAM and Booking Ruangan, on its own pages and in its own look.
 * Its admin lives in Journey Admin (/admin/hr), given per person in Super admin → Akses admin.
 */
export const HR_PATH = "/people";
const HR_API = "/api/hr";
export const hrPath = {
  /** Absen: today's masuk and pulang, and the way to clock in; `?daftar=1` opens enrolment. */
  home: HR_PATH,
  /** The bottom menu's other places (21 Nov 2026); switching between them never reloads. */
  history: `${HR_PATH}/riwayat`,
  requests: `${HR_PATH}/pengajuan`,
  profile: `${HR_PATH}/profil`,
  /** Tim (21 Nov 2026): who is on cuti, sakit, izin or dinas, as a calendar or a list. */
  team: `${HR_PATH}/tim`,
  enroll: `${HR_PATH}?daftar=1`,
  login: (next?: string) => `${HR_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
  forgot: `${HR_PATH}/lupa-password`,
  newPassword: (next?: string) => `${HR_PATH}/password-baru${next ? `?next=${enc(next)}` : ""}`,
};
export const hrApi = {
  /** GET: the person's absensi today, their face status, the office points, the last 14 days. */
  clockIn: `${HR_API}/absen`,
  /** POST {kind}: a nonce and its liveness steps; then upload {token, mime, size}; then submit. */
  clockInStart: `${HR_API}/absen/start`,
  clockInUpload: `${HR_API}/absen/upload`,
  clockInSubmit: `${HR_API}/absen/submit`,
  /** Enrolment: POST start, then the same upload, then POST {consent, token, embeddings, signals, photo}. */
  enrollStart: `${HR_API}/wajah/start`,
  enroll: `${HR_API}/wajah`,
  /** DELETE: the person withdraws consent; their face data goes. */
  face: `${HR_API}/wajah/saya`,
  /** POST: ask Admin HR to fix an absen (21 Nov 2026); with an id, DELETE withdraws a waiting request. */
  requests: `${HR_API}/revisi`,
  request: (id: string) => `${HR_API}/revisi/${id}`,
  /** GET ?bulan=YYYY-MM: the team's cuti, sakit, izin and dinas that month (21 Nov 2026); POST asks for one; with an id, DELETE withdraws a waiting one. */
  leaves: (month?: string) => `${HR_API}/cuti${month ? `?bulan=${month}` : ""}`,
  leave: (id: string) => `${HR_API}/cuti/${id}`,
};
/** Admin WG People in Journey Admin (20 Nov 2026): one page per section (src/components/hr-admin/sections.ts). */
export const HR_ADMIN = "/admin/hr";
const HR_ADMIN_API = "/api/admin/hr";
export const hrAdminPath = {
  /** Ringkasan: today's numbers, what to set up, and what waits. */
  home: HR_ADMIN,
  /** Perlu dicek: every clock-in that waits for a decision, newest first. */
  waiting: `${HR_ADMIN}/perlu-dicek`,
  /** Absen harian: everyone's masuk and pulang on one day (`tanggal`). */
  day: (date?: string) => `${HR_ADMIN}/absen${date ? `?tanggal=${date}` : ""}`,
  /** Wajah terdaftar: the reference faces, approving them, and Proses foto impor. */
  faces: `${HR_ADMIN}/wajah`,
  /** Titik kantor: the office points and their radius. */
  offices: `${HR_ADMIN}/kantor`,
  /** Revisi: what employees ask to fix, to approve or refuse (21 Nov 2026). */
  requests: `${HR_ADMIN}/revisi`,
  /** Cuti & izin: cuti, sakit, izin and dinas asked for, to approve or refuse (21 Nov 2026). */
  leaves: `${HR_ADMIN}/cuti`,
  /** Rekap bulanan: everyone × every day of a month, coloured like a spreadsheet (`bulan`). */
  month: (month?: string) => `${HR_ADMIN}/rekap${month ? `?bulan=${month}` : ""}`,
};
export const hrAdminApi = {
  /** GET ?tanggal=: everyone's masuk and pulang that day. */
  day: (date: string) => `${HR_ADMIN_API}/absen?tanggal=${date}`,
  /** GET: the clock-ins that wait. */
  waiting: `${HR_ADMIN_API}/absen/perlu-dicek`,
  /** PATCH {status, note}: Setujui or Tolak one clock-in; DELETE: Hapus absen (and its selfie). */
  record: (id: string) => `${HR_ADMIN_API}/absen/${id}`,
  /** GET: a redirect to the clock-in's selfie (five minutes). */
  selfie: (id: string) => `${HR_ADMIN_API}/absen/${id}/selfie`,
  /** POST: this clock-in's selfie becomes the person's reference face. */
  asReference: (id: string) => `${HR_ADMIN_API}/absen/${id}/acuan`,
  /** POST {employeeId, workDate, kind, time, zone, note}: a clock-in recorded by hand. */
  manual: `${HR_ADMIN_API}/absen/manual`,
  /** POST: delete the selfies older than 90 days (the admin presses it; no schedule). */
  oldSelfies: `${HR_ADMIN_API}/absen/selfie-lama`,
  /** GET: every reference face. */
  faces: `${HR_ADMIN_API}/wajah`,
  /** POST {action}: setujui, tolak, reset, or proses (an imported photo's embedding or why it is unreadable). */
  face: (employeeId: string) => `${HR_ADMIN_API}/wajah/${employeeId}`,
  /** GET: the reference photo (same origin, for Proses foto impor); `?lihat=1` redirects to storage. */
  facePhoto: (employeeId: string, view = false) => `${HR_ADMIN_API}/wajah/${employeeId}/foto${view ? "?lihat=1" : ""}`,
  /** POST {mime, size}: where Admin HR's reference photo for this person goes ("Unggah foto acuan"). */
  faceUpload: (employeeId: string) => `${HR_ADMIN_API}/wajah/${employeeId}/unggah`,
  /** GET/POST: the office points; PUT/DELETE one. */
  offices: `${HR_ADMIN_API}/kantor`,
  office: (id: string) => `${HR_ADMIN_API}/kantor/${id}`,
  /** GET: the revision requests; with an id, POST {approve, note} decides one. */
  requests: `${HR_ADMIN_API}/revisi`,
  request: (id: string) => `${HR_ADMIN_API}/revisi/${id}`,
  /** PUT {method}: how everyone clocks in (gerakan or foto). */
  method: `${HR_ADMIN_API}/metode`,
  /** PUT {time}: a masuk after this time (HH:MM, the office's zone) is Telat. */
  lateAfter: `${HR_ADMIN_API}/jam-masuk`,
  /** GET: the cuti/sakit/izin/dinas requests; with an id, POST {approve, note} decides one. */
  leaves: `${HR_ADMIN_API}/cuti`,
  leave: (id: string) => `${HR_ADMIN_API}/cuti/${id}`,
  /** POST {note}: withdraw a waiting or approved one. */
  leaveCancel: (id: string) => `${HR_ADMIN_API}/cuti/${id}/batal`,
  /** GET ?bulan=YYYY-MM: Rekap bulanan's cells. */
  month: (month: string) => `${HR_ADMIN_API}/rekap?bulan=${month}`,
};

/*
 * WG Coffee (25 Nov 2026, docs/coffee/RENCANA-PENERAPAN.md): employees claim a drink of the
 * office JumpStart machine at /coffee (the same employee account as WAM, Booking Ruangan and WG
 * People, on its own sign-in pages), GA sends meeting orders from the tablet at /coffee/ga, and the
 * pengelola process them in Journey Admin (/admin/coffee, the "WG Coffee" grant of
 * Super admin → Akses admin). "COFFEE" holds an O, so it can never be an event's short code.
 */
export const COFFEE_PATH = "/coffee";
/** The address parameter of Mode GA that names one sent order. */
export const COFFEE_GA_ORDER = "pesanan";
/** ?dari=ga on Lupa password: the tablet's sign-in is the way back. */
export const COFFEE_FROM = "dari";
const COFFEE_API = "/api/coffee";
export const coffeePath = {
  /** Menu: the drinks and what is left of this month's quota. */
  home: COFFEE_PATH,
  /** Pesanan saya: the person's claims and where each stands; switching tabs never reloads. */
  orders: `${COFFEE_PATH}/pesanan`,
  /** Mode GA: the tablet for meeting orders (GA and the pengelola only). */
  ga: `${COFFEE_PATH}/ga`,
  /** The note on the employee app's Menu for someone without Mode GA (older links; the tablet's own sign-in says it since 26 Nov 2026). */
  gaDenied: `${COFFEE_PATH}?pesan=ga`,
  /** The tablet's own sign-in (26 Nov 2026): the GA officer's employee account, then straight to Mode GA. Signed in without Mode GA, it says so. */
  gaLogin: (next?: string) => `${COFFEE_PATH}/ga/masuk${next ? `?next=${enc(next)}` : ""}`,
  /** Lupa password as reached from the tablet's sign-in: it leads back there. */
  gaForgot: `${COFFEE_PATH}/lupa-password?${COFFEE_FROM}=ga`,
  /** Mode GA opened on one sent order (where a notification about it leads; the tablet stays in the guest book while a guest holds it). */
  gaOrder: (id: string) => `${COFFEE_PATH}/ga?${COFFEE_GA_ORDER}=${enc(id)}`,
  login: (next?: string) => `${COFFEE_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
  forgot: `${COFFEE_PATH}/lupa-password`,
  newPassword: (next?: string) => `${COFFEE_PATH}/password-baru${next ? `?next=${enc(next)}` : ""}`,
  manifest: `${COFFEE_PATH}/manifest.webmanifest`,
  serviceWorker: `${COFFEE_PATH}/sw.js`,
  /** The service worker's scope: the app's own address without a slash, so /coffee itself is controlled too (next.config.ts allows it with Service-Worker-Allowed). */
  scope: COFFEE_PATH,
  /** The scope the worker had before the F2 audit; a device that registered it then lets go of it (pwa.ts). */
  oldScope: `${COFFEE_PATH}/`,
  /** A drink's photo (public/coffee/drinks), by its slug of src/lib/coffee/menu.ts. */
  photo: (slug: string) => `${COFFEE_PATH}/drinks/${enc(slug)}.jpg`,
  /** An app icon of public/coffee, e.g. "icon-192.png". */
  icon: (name: string) => `${COFFEE_PATH}/${enc(name)}`,
  /** The square picture of the link preview (public/coffee/og-square.jpg, 1200 × 1200). */
  preview: `${COFFEE_PATH}/og-square.jpg`,
};
export const coffeeApi = {
  /** GET: the person's quota this month and their claims; polled while one is being processed. */
  state: `${COFFEE_API}/state`,
  /** POST {slug, temperature, sugar, ice, key}: one claim. */
  claims: `${COFFEE_API}/claims`,
  /** DELETE: the person cancels their own claim while it is still being processed. */
  claim: (id: string) => `${COFFEE_API}/claims/${enc(id)}`,
  /** GET: today's meeting orders, the people to pick as PIC or team, the rooms (Mode GA). */
  gaState: `${COFFEE_API}/ga/state`,
  /** POST {room, picId, guest?, guestCount?, parentId?, items, key}: one meeting order (Mode GA). */
  gaMeetings: `${COFFEE_API}/ga/meetings`,
  /** POST {pin}: is this the PIN GA? (leaving the guest menu book) */
  gaPin: `${COFFEE_API}/ga/pin`,
  /** Web push (F4): GET the public key and this device's state, POST subscribe, DELETE unsubscribe. */
  push: `${COFFEE_API}/push`,
  pushTest: `${COFFEE_API}/push/test`,
};
/** Pengelola WG Coffee in Journey Admin: Antrean, Rekap, Pengaturan. */
export const COFFEE_ADMIN = "/admin/coffee";
const COFFEE_ADMIN_API = "/api/admin/coffee";
export const coffeeAdminPath = {
  /** Antrean: what waits, oldest first, and what was just processed. */
  home: COFFEE_ADMIN,
  /** Antrean with Catat manual open. */
  manual: `${COFFEE_ADMIN}?catat=1`,
  /** Rekap: a month (or a span of days) as a summary and a row per drink. */
  recap: (month?: string) => `${COFFEE_ADMIN}/rekap${month ? `?bulan=${enc(month)}` : ""}`,
  /** Pengaturan: the quotas; who holds access and the rooms are read only. */
  settings: `${COFFEE_ADMIN}/pengaturan`,
  /** Menu: the drinks the pengelola adds, changes, orders, hides and deletes (F6). */
  menu: `${COFFEE_ADMIN}/menu`,
};
export const coffeeAdminApi = {
  /** GET: the queue; polled every ten seconds while the tab shows. */
  queue: `${COFFEE_ADMIN_API}/queue`,
  /** POST: Selesai diproses. */
  finish: (id: string) => `${COFFEE_ADMIN_API}/orders/${enc(id)}/selesai`,
  /** POST {note}: Tolak, with a note for the one who ordered. */
  reject: (id: string) => `${COFFEE_ADMIN_API}/orders/${enc(id)}/tolak`,
  /** POST: Urungkan, back to the queue (the processor only, within five minutes). */
  reopen: (id: string) => `${COFFEE_ADMIN_API}/orders/${enc(id)}/urungkan`,
  /** POST: Batalkan catatan, for a record made by hand (Catat manual) only. */
  cancelManual: (id: string) => `${COFFEE_ADMIN_API}/orders/${enc(id)}/batalkan`,
  /** POST: Catat manual. */
  manual: `${COFFEE_ADMIN_API}/manual`,
  /** GET ?bulan=YYYY-MM: the active employees to pick from, with the claims used that month. */
  people: (month?: string) => `${COFFEE_ADMIN_API}/people${month ? `?bulan=${enc(month)}` : ""}`,
  /** GET ?dari=&sampai=&jenis=&status=&q=: Rekap's rows and summary. */
  recap: (filter: Record<string, string | undefined>) => `${COFFEE_ADMIN_API}/rekap${query(filter)}`,
  /** GET: the same filter as a file, .csv (Detail) or .xlsx (Detail and Ringkasan). */
  recapExport: (format: "csv" | "xlsx", filter: Record<string, string | undefined>) => `${COFFEE_ADMIN_API}/rekap/export${query({ format, ...filter })}`,
  /** GET the quotas and who holds access; PUT {karyawan, ga, intern}. */
  settings: `${COFFEE_ADMIN_API}/settings`,
  /** PUT {pin}: the pengelola sets the PIN GA. */
  gaPin: `${COFFEE_ADMIN_API}/settings/pin`,
  /** GET: the whole menu with how often each drink was ordered. POST: a new drink. */
  menu: `${COFFEE_ADMIN_API}/menu`,
  /** PUT: change a drink. PATCH {active}: hide or show it. DELETE: only a drink no order ever used. */
  drink: (slug: string) => `${COFFEE_ADMIN_API}/menu/${enc(slug)}`,
  /** POST (multipart, field "file"): the drink's photo, cropped square on the server. */
  drinkPhoto: (slug: string) => `${COFFEE_ADMIN_API}/menu/${enc(slug)}/foto`,
  /** PUT {slugs}: the menu's order. */
  menuOrder: `${COFFEE_ADMIN_API}/menu/urutan`,
  /** PUT: which options (temperature, sugar, ice) each audience is asked with a drink (F6). */
  options: `${COFFEE_ADMIN_API}/settings/opsi`,
  /** Web push for the pengelola (F4). */
  push: `${COFFEE_ADMIN_API}/push`,
};
/** JumpStart's own ordering page: the pengelola buys there by hand (never automated). */
export const JUMPSTART_URL = "https://jumpstart.id/outlet/menu";

/*
 * TV Announcement: an office TV opens /tv/{address} with no sign-in, e.g. /tv/lobi; the address
 * is the TV's short slug, picked by the admin and open on purpose (an older TV's is its long key).
 * Outside /wam and /admin on purpose: no login, no app frame.
 */
export const tvPath = (key: string) => `/tv/${enc(key)}`;
/** The TV during Christmas Tree Lighting (3 Des 2026): every symbol, and once open, its spot and people. */
export const tvTreePath = (key: string) => `/tv/${enc(key)}/treelight`;
/** The one address for every TV: the same board, without naming a TV (so Admin WAM cannot tell which TV is on). */
export const TV_HOME_PATH = "/tv";
/**
 * The board for an old TV browser that cannot run the board's script (a Samsung of 2017, an LG on
 * webOS): the TV's list as plain HTML, one item a load. /tv/lite for the one address,
 * /tv/{address}/lite for one TV; `?s=` is the item on show (an older `?v=hari|minggu` still works).
 */
export const tvLitePath = (key?: string | null, item?: string) =>
  `${key ? `/tv/${enc(key)}` : TV_HOME_PATH}/lite${item ? `?s=${enc(item)}` : ""}`;
export const tvHomeApi = {
  /** GET: what TVs play now. */
  feed: "/api/tv",
  /** GET: one picture, through this site. */
  image: (slideId: string) => `/api/tv/image/${slideId}`,
};
export const tvApi = {
  /** GET: what the TV plays now; `?w=&h=` tell the admin how big the screen is. */
  feed: (key: string) => `/api/tv/${enc(key)}`,
  /** GET: one picture, through this site (storage stays private). */
  image: (key: string, slideId: string) => `/api/tv/${enc(key)}/image/${slideId}`,
  /** GET: Christmas Tree Lighting for the TV; and a person's photo for it, only while the spots are open. */
  tree: (key: string) => `/api/tv/${enc(key)}/treelight`,
  treePhoto: (key: string, employeeId: string) => `/api/tv/${enc(key)}/treelight/foto/${employeeId}`,
};
/** Admin WAM → Telegram (any admin, 12 Nov 2026): GET the bot and groups; POST {action} webhook, install, sample, topic, remove. */
export const praWamTelegramApi = "/api/admin/wam/telegram";
/** Admin WAM → Arsip MoM (any admin): the list, a MoM's PDF, a photo (view, download, bytes), a photo to the TV, Excel rekap. */
export const momCabinetApi = {
  list: "/api/admin/wam/mom",
  pdf: (sessionId: string) => `/api/admin/wam/mom/${sessionId}/pdf`,
  /** The MoM as a Word file, to change it (13 Nov 2026). */
  docx: (sessionId: string) => `/api/admin/wam/mom/${sessionId}/docx`,
  /** The MoM uploaded as a file (13 Nov 2026): a download, or its bytes for a zip made in the browser. */
  file: (sessionId: string) => `/api/admin/wam/mom/${sessionId}/file`,
  fileBytes: (sessionId: string) => `/api/admin/wam/mom/${sessionId}/file?berkas=1`,
  photo: (photoId: string) => `/api/admin/wam/mom/photos/${photoId}`,
  photoDownload: (photoId: string, name: string) => `/api/admin/wam/mom/photos/${photoId}?unduh=${encodeURIComponent(name)}`,
  photoFile: (photoId: string) => `/api/admin/wam/mom/photos/${photoId}?berkas=1`,
  photoTv: (photoId: string) => `/api/admin/wam/mom/photos/${photoId}/tv`,
  photosTv: "/api/admin/wam/mom/photos/tv",
  export: "/api/admin/wam/mom/export",
} as const;
/** Admin WAM → TV Announcement (any admin). */
const TV_ADMIN_API = "/api/admin/wam/tv";
/** The Werkudara welcome sign's background (from "Welcome Sign Template.pptx"), a file of the site, in public/wam: a file under public/tv is answered by the TV page (/tv/{slug}) instead. */
export const TV_WELCOME_ART = "/wam/tv-welcome-werkudara.webp";
/**
 * The team's birthday card, blank (its paper, mark, "Birthday", frame, flowers and foot; no name, date, person or wish), and the
 * flowers of it that stand in front of the person. Made from a finished card of the team's; files of the site, in public/wam.
 */
export const TV_BIRTHDAY_CARD = "/wam/tv-bday-card.webp";
export const TV_BIRTHDAY_FLOWERS = "/wam/tv-bday-flowers.webp";
/** Werkudara's mark (the winged horse), a black shape on nothing: the TV's waiting screen cuts it out of the sign's blue. */
export const TV_MARK = "/werkudara-mark.png";
/** GET: a meeting photo of the "Foto meeting" template, for a TV, through this site (12 Nov 2026). */
export const tvMeetingPhotoApi = (photoId: string) => `/api/tv/foto-meeting/${photoId}`;
/** GET: an event photo of the "Foto acara" template, for a TV, through this site (8 Dec 2026). */
/** GET: the photo on an employee's birthday card, for a TV, by a mark of the person (never their id); `version` is the photo's own (8 Dec 2026). */
export const tvBirthdayPhotoApi = (token: string, version?: string) => `/api/tv/foto-ulang-tahun/${token}${version ? `?v=${enc(version)}` : ""}`;
export const tvEventPhotoApi = (photoId: string) => `/api/tv/foto-acara/${photoId}`;
/** A person's photo on WLM's ranking, for every TV: by a mark of the person (never their id), `version` the photo's own. */
export const tvRankPhotoApi = (token: string, version?: string) => `/api/tv/foto-peringkat/${token}${version ? `?v=${enc(version)}` : ""}`;
/** GET: a video file of the playlist, for a TV; answers with a short-lived address in storage. */
export const tvVideoApi = (itemId: string) => `/api/tv/video/${itemId}`;
/** GET: the sound file of a picture row, for a TV; answers with a short-lived address in storage. */
export const tvAudioApi = (itemId: string) => `/api/tv/audio/${itemId}`;
export const praWamTvApi = {
  /** GET: the TVs, the pictures and the settings. */
  list: TV_ADMIN_API,
  /** GET: what a TV would play now, for the preview. */
  feed: `${TV_ADMIN_API}/feed`,
  /** POST {name, slug}: a new TV at /tv/{slug}. */
  screens: `${TV_ADMIN_API}/screens`,
  /** PATCH {name?, slug?}: rename or move the TV; DELETE: its address stops working. */
  screen: (id: string) => `${TV_ADMIN_API}/screens/${id}`,
  /** PUT {showSchedule, scheduleSeconds}. */
  settings: `${TV_ADMIN_API}/settings`,
  /** POST {mime, size}: an upload address for one picture. */
  slideStart: `${TV_ADMIN_API}/slides/start`,
  /** POST: the picture is uploaded; check it and add it to the loop. */
  slideConfirm: `${TV_ADMIN_API}/slides/confirm`,
  /** PATCH {title?, seconds?, active?}; DELETE removes the picture. */
  slide: (id: string) => `${TV_ADMIN_API}/slides/${id}`,
  /** GET: one picture, for the admin's list and preview. */
  slideImage: (id: string) => `${TV_ADMIN_API}/slides/${id}/image`,
  /** PUT {ids}: the pictures in a new order. */
  order: `${TV_ADMIN_API}/slides/order`,
  /** POST {kind, title?, body?}: a template (one of each) or a text joins the playlist. */
  items: `${TV_ADMIN_API}/items`,
  /** PATCH: a row's text, duration, on/off, dates, hours and TVs; DELETE removes it (a picture's row with its picture). */
  item: (id: string) => `${TV_ADMIN_API}/items/${id}`,
  /** PUT {ids}: the playlist in a new order. */
  itemOrder: `${TV_ADMIN_API}/items/order`,
  /** POST {action: hapus | sembunyikan | tayangkan, ids}: several rows at once. */
  itemBulk: `${TV_ADMIN_API}/items/bulk`,
  /** POST {mime, size}: an upload address for one video file. */
  videoStart: `${TV_ADMIN_API}/videos/start`,
  /** POST: the video is uploaded; check it and add it to the playlist. */
  videoConfirm: `${TV_ADMIN_API}/videos/confirm`,
  /** POST {itemId, mime, size}: an upload address for the sound file of one picture row. */
  audioStart: `${TV_ADMIN_API}/audio/start`,
  /** POST: the sound file is uploaded; check it and keep it with its picture row. */
  audioConfirm: `${TV_ADMIN_API}/audio/confirm`,
  /** POST {itemId, minutes, screenIds}: one row takes the TVs over (Tayangkan sekarang); DELETE stops it. */
  takeover: `${TV_ADMIN_API}/now`,
  /** POST: ask one TV to load its page afresh. */
  screenReload: (id: string) => `${TV_ADMIN_API}/screens/${id}/reload`,
};
/**
 * Admin TV: TV Announcement's own admin, outside Admin WAM (10 Nov 2026), with the same admin
 * sign-in. Pantauan (which TV is on and what it shows), Tayangan (the playlist), Layar TV (the
 * addresses), Tampilan (dark or light, the QR code), and the board as a TV plays it.
 */
export const TV_ADMIN = "/admin/tv";
export const tvAdminPath = {
  home: TV_ADMIN,
  /** Layar acara (15 Des 2026): the event screens and their operator panel. */
  events: `${TV_ADMIN}/acara`,
  event: (id: string) => `${TV_ADMIN}/acara/${id}`,
  playlist: `${TV_ADMIN}/tayangan`,
  screens: `${TV_ADMIN}/layar`,
  look: `${TV_ADMIN}/tampilan`,
  preview: `${TV_ADMIN}/pratinjau`,
};

/*
 * Admin Wellbeing (16 Nov 2026, docs/rancangan-wellbeing.md): the office wellbeing programme's admin,
 * one client app (no page load between its menus). Hari ini (what needs doing), Periksa (activities
 * to check), Karyawan (points per person, Tambah poin to many), Pengaturan (catalogue and rules).
 */
// The address is /admin/wlm (WLM, the programme's name, 18 Nov 2026); /admin/wellbeing redirects here.
export const WELLBEING_ADMIN = "/admin/wlm";
// Hadiah (18 Nov 2026): the rewards and the claims to decide.
export const WELLBEING_ADMIN_SECTIONS = ["hari-ini", "periksa", "karyawan", "hadiah", "laporan", "pengaturan"] as const;
export type WellbeingAdminSection = (typeof WELLBEING_ADMIN_SECTIONS)[number];
export const wellbeingAdminPath = (section: WellbeingAdminSection = "hari-ini") => section === "hari-ini" ? WELLBEING_ADMIN : `${WELLBEING_ADMIN}/${section}`;
const WELLBEING_ADMIN_API = "/api/admin/wellbeing";
export const wellbeingAdminApi = {
  overview: `${WELLBEING_ADMIN_API}/overview`,
  activities: (query: Record<string, string | undefined> = {}) => {
    const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1])).toString();
    return `${WELLBEING_ADMIN_API}/activities${search ? `?${search}` : ""}`;
  },
  activity: (id: string) => `${WELLBEING_ADMIN_API}/activities/${id}`,
  /** POST { ids, checked }: Konfirmasi yang dipilih (17 Nov 2026). */
  check: `${WELLBEING_ADMIN_API}/activities/check`,
  /** POST the choice, answers the .xlsx (17 Nov 2026). */
  export: `${WELLBEING_ADMIN_API}/export`,
  people: (period: "month" | "all") => `${WELLBEING_ADMIN_API}/people?period=${period}`,
  person: (id: string) => `${WELLBEING_ADMIN_API}/people/${id}`,
  points: `${WELLBEING_ADMIN_API}/points`,
  pointBatch: (batchId: string, employeeId?: string) => `${WELLBEING_ADMIN_API}/points/${batchId}${employeeId ? `?employee=${employeeId}` : ""}`,
  catalog: `${WELLBEING_ADMIN_API}/catalog`,
  catalogItem: (code: string) => `${WELLBEING_ADMIN_API}/catalog/${encodeURIComponent(code)}`,
  settings: `${WELLBEING_ADMIN_API}/settings`,
  /** PUT: Kontrol aplikasi karyawan (17 Nov 2026). */
  appControls: `${WELLBEING_ADMIN_API}/settings/app`,
  /** GET the office's Strava app; POST Aktifkan webhook (18 Nov 2026). */
  strava: `${WELLBEING_ADMIN_API}/strava`,
  /** Hadiah (18 Nov 2026): GET everything, POST a new reward. */
  rewards: `${WELLBEING_ADMIN_API}/rewards`,
  /** PATCH (change) or DELETE (never claimed) one reward. */
  reward: (id: string) => `${WELLBEING_ADMIN_API}/rewards/${id}`,
  /** POST { mime, size }: where to upload one reward photo. */
  rewardUploads: `${WELLBEING_ADMIN_API}/rewards/uploads`,
  /** GET a voucher's unique codes and who got each (migration 202611180004). */
  rewardCodes: (id: string) => `${WELLBEING_ADMIN_API}/rewards/${id}/codes`,
  /** POST { action, reason, code }: approve, hand over (a typed-in voucher code with it), or reject a claim. */
  claim: (id: string) => `${WELLBEING_ADMIN_API}/rewards/claims/${id}`,
};

/*
 * Wellbeing for employees (17 Nov 2026): one client app at /wlm (Beranda, Riwayat, Peringkat,
 * Profil; Catat is a sheet), signed in with the WAM account on its own page /wlm/masuk. WLM
 * (Werkudara Life Mode) is the programme's name, as in the old app; /wellbeing redirects here (18 Nov 2026).
 */
export const WELLBEING_PATH = "/wlm";
export const wellbeingPath = {
  home: WELLBEING_PATH,
  section: (section: "beranda" | "riwayat" | "peringkat" | "profil") => section === "beranda" ? WELLBEING_PATH : `${WELLBEING_PATH}/${section}`,
  login: (next?: string) => `${WELLBEING_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
};
const WELLBEING_API = "/api/wellbeing";
export const wellbeingApi = {
  home: `${WELLBEING_API}/home`,
  catalog: `${WELLBEING_API}/catalog`,
  activities: (filter: string, before?: string) => `${WELLBEING_API}/activities?filter=${filter}${before ? `&before=${enc(before)}` : ""}`,
  activity: (id: string) => `${WELLBEING_API}/activities/${id}`,
  log: `${WELLBEING_API}/activities`,
  uploads: `${WELLBEING_API}/uploads`,
  leaderboard: (period: "month" | "all", dim: string) => `${WELLBEING_API}/leaderboard?period=${period}&dim=${dim}`,
  ledger: `${WELLBEING_API}/ledger`,
  /** Strava (18 Nov 2026). GET my connection, DELETE Putuskan. */
  strava: `${WELLBEING_API}/strava`,
  /** GET (a page visit): off to Strava's page to allow WLM; Strava comes back to stravaCallback. */
  stravaConnect: `${WELLBEING_API}/strava/connect`,
  stravaCallback: `${WELLBEING_API}/strava/callback`,
  /** POST: Sinkronkan sekarang. */
  stravaSync: `${WELLBEING_API}/strava/sync`,
  /** Strava's webhook (its check and its events). */
  stravaWebhook: `${WELLBEING_API}/strava/webhook`,
  /** POST { period, from, to }: Unduh rekap saya, my own data as an Excel file (19 Nov 2026). */
  export: `${WELLBEING_API}/export`,
  /** Hadiah (18 Nov 2026): my saldo, the rewards, my claims. */
  rewards: `${WELLBEING_API}/rewards`,
  /** POST { rewardId, note }: ask for a reward. */
  claims: `${WELLBEING_API}/rewards/claims`,
  /** POST: cancel my claim while it waits. */
  claim: (id: string) => `${WELLBEING_API}/rewards/claims/${id}`,
};

/*
 * Refleksi Leader (19 Nov 2026): the reflection leaders write before the Leadership Reset training.
 * No sign-in: the form is open at /leadership-reset; a leader's own answer, the CMS and the coach's
 * page open by a key each. A leader's key stays after "#", so it never reaches a server or its logs;
 * the CMS and coach keys sit in their address and go to the APIs in a header, never in a query.
 */
export const LEADERSHIP_RESET_PATH = "/refleksi";
export const LEADERSHIP_RESET_SECTIONS = ["ringkasan", "isi"] as const;
export type LeadershipResetSection = (typeof LEADERSHIP_RESET_SECTIONS)[number];
export const leadershipResetPath = {
  home: LEADERSHIP_RESET_PATH,
  own: (key: string) => `${LEADERSHIP_RESET_PATH}#jawaban=${key}`,
  /** /refleksi/kelola: the CMS, open to anyone with the address (19 Nov 2026). */
  cmsHome: `${LEADERSHIP_RESET_PATH}/kelola`,
  cmsSection: (section: LeadershipResetSection) => `${LEADERSHIP_RESET_PATH}/kelola${section === "ringkasan" ? "" : `?bagian=${section}`}`,
  cms: (key: string, section: LeadershipResetSection = "ringkasan") => `${LEADERSHIP_RESET_PATH}/kelola/${key}${section === "ringkasan" ? "" : `?bagian=${section}`}`,
};
const LEADERSHIP_RESET_API = "/api/leadership-reset";
/** The header the CMS and coach keys travel in. */
export const LEADERSHIP_RESET_KEY_HEADER = "x-refleksi-key";
export const leadershipResetApi = {
  /** PUT: save my answer (new or changed). POST {key}: read it back. */
  answer: `${LEADERSHIP_RESET_API}/jawaban`,
  /** CMS (key header). GET the overview. */
  cms: `${LEADERSHIP_RESET_API}/kelola`,
  /** PUT {content, isOpen}. */
  cmsForm: `${LEADERSHIP_RESET_API}/kelola/form`,
  /** DELETE: one answer (a test or a double). */
  cmsResponse: (id: string) => `${LEADERSHIP_RESET_API}/kelola/jawaban/${enc(id)}`,
  /** GET: every answer as Excel. */
  cmsExcel: `${LEADERSHIP_RESET_API}/kelola/excel`,
};

/**
 * Journey Hosting (8 Dec 2026): the phone app where the committee fills in an office visit and HR/GA
 * prepare it. The employee's one account (the same as WAM, Booking, WG People and Coffee).
 */
export const HOSTING_PATH = "/hosting";
export const hostingPath = {
  home: HOSTING_PATH,
  login: (next?: string) => `${HOSTING_PATH}/masuk${next ? `?next=${enc(next)}` : ""}`,
  forgot: `${HOSTING_PATH}/lupa-password`,
  newPassword: (next?: string) => `${HOSTING_PATH}/password-baru${next ? `?next=${enc(next)}` : ""}`,
};
/** A guest's own invitation page (the token is the guest's, 32 hex). */
export const hostingGuestPath = (token: string) => `/k/${enc(token)}`;
/** The guest page's own calendar file (the shared one belongs to a stored event). */
export const hostingGuestCalendar = (token: string) => `/api/events/hosting/i/${enc(token)}/kalender.ics`;
/** Admin Hosting (9 Dec 2026): the GA/HR/super admin's pages in Journey Admin (/admin/hosting); the app keeps its own Admin in Akun for the phone. */
export const HOSTING_ADMIN = "/admin/hosting";
const HOSTING_ADMIN_API = "/api/admin/hosting";
export const hostingAdminPath = {
  /** Ringkasan; the other sections are ?bagian=kunjungan|tamu|pengaturan (the same pages as the prototype at /dev-preview/hosting-admin). */
  home: HOSTING_ADMIN,
  /** Pengaturan: the lists (relations, rooms) and the GA group link. */
  settings: `${HOSTING_ADMIN}?bagian=pengaturan`,
};
export const hostingAdminApi = {
  /** PUT {gaGroup, relations, venues, meals, venueRooms}: the settings. */
  settings: `${HOSTING_ADMIN_API}/settings`,
  /** GET: a visit's BEO as a PDF. */
  beo: (id: string) => `${HOSTING_ADMIN_API}/visits/${enc(id)}/beo`,
  /** GET: a visit's photo link and photos. */
  photos: (id: string) => `${HOSTING_ADMIN_API}/visits/${enc(id)}/photos`,
  /** GET: downloads the original of a visit photo. */
  photo: (id: string, photoId: string) => `${HOSTING_ADMIN_API}/visits/${enc(id)}/photos/${enc(photoId)}`,
};
const HOSTING_API = "/api/hosting";
export const hostingApi = {
  /** GET: who is signed in, whether they run Admin, every visit as they may read it, and the lists GA/HR keep. */
  state: `${HOSTING_API}/state`,
  /** POST: a new visit. */
  visits: `${HOSTING_API}/visits`,
  /** PATCH {kind, …}: one change to a visit. */
  visit: (id: string) => `${HOSTING_API}/visits/${enc(id)}`,
  /** PUT: the GA group link and the short-answer lists (HR/GA). */
  settings: `${HOSTING_API}/settings`,
  /** GET ?date=&time=&end=: the office floor plan's rooms, and the bookings that hold one during the visit's hours (10 Dec 2026). */
  rooms: (slot?: { date: string; time: string; end: string }) => `${HOSTING_API}/rooms${slot ? query({ date: slot.date, time: slot.time, end: slot.end }) : ""}`,
  /** POST (multipart, "file"): a photo for the lobby TV of a visit; the answer is the address the TV loads it from. */
  photo: (id: string) => `${HOSTING_API}/visits/${enc(id)}/foto`,
  /** GET: the BEO of a visit as a PDF (its owner and HR/GA). */
  beo: (id: string) => `${HOSTING_API}/visits/${enc(id)}/beo`,
  /** GET the visit's photo link and photos; POST makes the link; PATCH {active?, toTv?, renew?} changes it. */
  gallery: (id: string) => `${HOSTING_API}/visits/${enc(id)}/photos`,
  /** GET downloads the original; PATCH {onTv}; DELETE removes the photo. */
  galleryPhoto: (id: string, photoId: string) => `${HOSTING_API}/visits/${enc(id)}/photos/${enc(photoId)}`,
};

// Unggah foto (/up), 10 Dec 2026: one place for every photo upload; an album's address is set in its admin.
export const UP_ADMIN = "/admin/up";
export const upAlbumPath = (slug: string) => `/up/${slug}`;
export const upWallPath = (slug: string) => `/up/${slug}/wall`;
export const upApi = {
  start: (slug: string) => `/api/up/${slug}`,
  complete: (slug: string, id: string) => `/api/up/${slug}/${id}/complete`,
  wish: (slug: string) => `/api/up/${slug}/wish`,
  /** This phone's own wish: read it, change it (one wish per phone). */
  mine: (slug: string) => `/api/up/${slug}/mine`,
  pin: (slug: string) => `/api/up/${slug}/pin`,
  wall: (slug: string) => `/api/up/${slug}/wall`,
  /** The wall's video (11 Dec 2026): a short-lived address in storage. `v` changes with the file. */
  video: (slug: string, v: string) => `/api/up/${slug}/video?v=${v}`,
  adminVideo: (id: string) => `/api/admin/up/albums/${id}/video`,
  photo: (slug: string, id: string, size: "large" | "thumb") => `/api/up/${slug}/p/${id}?s=${size}`,
  adminAlbums: "/api/admin/up/albums",
  adminAlbum: (id: string) => `/api/admin/up/albums/${id}`,
  adminItems: (id: string) => `/api/admin/up/albums/${id}/items`,
  adminItem: (id: string, itemId: string) => `/api/admin/up/albums/${id}/items/${itemId}`,
  adminDownload: (id: string, itemId: string) => `/api/admin/up/albums/${id}/items/${itemId}/download`,
};

/* Layar acara (15 Des 2026): an event screen (/screen/<alamat>) run from Admin TV > Layar acara. */
export const screenPath = (slug: string) => `/screen/${slug}`;
export const screenApi = {
  feed: (slug: string) => `/api/screen/${slug}`,
  next: (slug: string) => `/api/screen/${slug}/next`,
  file: (slug: string, sceneId: string) => `/api/screen/${slug}/file/${sceneId}`,
  adminScreens: "/api/admin/tv/acara",
  adminScreen: (id: string) => `/api/admin/tv/acara/${id}`,
  adminScenes: (id: string) => `/api/admin/tv/acara/${id}/scenes`,
  adminScene: (id: string, sceneId: string) => `/api/admin/tv/acara/${id}/scenes/${sceneId}`,
};
