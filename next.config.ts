import type { NextConfig } from "next";

// Personal invitations and tickets carry a secret in the address: no referrer, no cache, no index.
const personalHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];
// HR Werkudara (/hr, 20 Nov 2026): absensi with the face and the office point, and Admin HR's
// "Pakai lokasi saya" for office points. Camera and location for this site only.
const faceAndPlace = [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" }];
const sameOriginFrame = [{ key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Content-Security-Policy", value: "frame-ancestors 'self'" }];

const config: NextConfig = {
  poweredByHeader: false,
  // Panduan ke Werkudara: the office's public guide for every visitor, a finished page served as it
  // was designed (public/panduan-ke-werkudara), not an event.
  async rewrites() {
    // beforeFiles, not the default afterFiles: Next adds the intercepting routes ((app)/@sheet/(.)agenda/[id], Detail sesi as a
    // sheet over the screen) as beforeFiles rewrites whose source is the folder's address (/wam/acara/agenda/:id). The address
    // /wam2026/agenda/x must already be /wam/acara/agenda/x when they are tried, else the sheet is never intercepted: a tap on a
    // session went to the full Agenda page (its skeleton behind the sheet, and Beranda left behind).
    // The photographers' upload page (keputusan 43) is not part of Main WAM: it has no sign-in, no frame and no gate, so it is served from
    // its own page (src/app/fotografer) before the general rule below sends /wam2026/* into the app.
    return { beforeFiles: [{ source: "/wam2026/fotografer/:link", destination: "/fotografer/:link" }, { source: "/wam2026", destination: "/wam/acara" }, { source: "/wam2026/:path*", destination: "/wam/acara/:path*" }] };
  },
  async redirects() {
    return [
      // WAM 2026 (the event app) is published as /wam2026; the folder stays src/app/wam/acara (it shares /wam's layout) and
      // the rewrite below serves it. The old address keeps working for links already sent.
      // Never permanent: with replacePraWam on, src/proxy.ts sends /wam2026 to /wam, and a phone that had stored
      // "/wam/acara is /wam2026" for good would keep that answer after the switch is turned back.
      { source: "/wam/acara", destination: "/wam2026", permanent: false },
      { source: "/wam/acara/:path*", destination: "/wam2026/:path*", permanent: false },
      // Ringkasan panitia/BOD in the event app was removed on 23 Nov 2026 (the owner's ask); old links land on Beranda, not a 404.
      { source: "/wam2026/ringkasan/:path*", destination: "/wam2026", permanent: false },
      { source: "/wam/acara/ringkasan/:path*", destination: "/wam2026", permanent: false },
      { source: "/panduan", destination: "/your-visit", permanent: false },
      // Christmas Tree Lighting moved from /pohon-natal to /treelight (3 Des 2026, the owner's ask: shorter, more general).
      { source: "/wam/pohon-natal", destination: "/wam/treelight", permanent: true },
      { source: "/admin/wam/pohon-natal", destination: "/admin/wam/treelight", permanent: true },
      { source: "/tv/:key/pohon-natal", destination: "/tv/:key/treelight", permanent: true },
      // WG People moved from /hr to /people (21 Nov 2026, the owner's ask); old links and installs keep working.
      { source: "/hr", destination: "/people", permanent: true },
      { source: "/hr/:path*", destination: "/people/:path*", permanent: true },
      // WG Coffee: the pengelola page was first planned at /coffee/hr; it lives in Journey Admin (25 Nov 2026).
      { source: "/coffee/hr", destination: "/admin/coffee", permanent: false },
      { source: "/coffee/hr/:path*", destination: "/admin/coffee", permanent: false },
      { source: "/panduan-ke-werkudara", destination: "/your-visit", permanent: false },
      // The app was first published as /pra-wam with Indonesian paths; it is WAM now (Pra WAM is a
      // phase inside it). Old links and printed QR codes keep working.
      { source: "/pra-wam/absen/:token", destination: "/wam/check-in/:token", permanent: true },
      { source: "/pra-wam/masuk", destination: "/wam/login", permanent: true },
      { source: "/pra-wam/atur-password", destination: "/wam/reset-password", permanent: true },
      { source: "/pra-wam/:path*", destination: "/wam", permanent: true },
      // WAM's settings moved from the super admin to Admin WAM, for every admin; only Data karyawan stays.
      { source: "/admin/super/pra-wam", destination: "/admin/wam", permanent: true },
      { source: "/admin/super/wam", destination: "/admin/wam", permanent: true },
      // "Unit dan jabatan" left Admin WAM: units are imported with Data karyawan (super admin).
      { source: "/admin/wam/unit", destination: "/admin/super/karyawan", permanent: true },
      // Appraisal became Book (room booking for everyone); query strings (?date=, ?edit=) pass through.
      { source: "/wam/appraisal/book", destination: "/wam/book/new", permanent: true },
      { source: "/wam/appraisal", destination: "/wam/book", permanent: true },
      // Lemari MoM was renamed Arsip MoM (12 Nov 2026) the day it opened.
      { source: "/admin/wam/lemari-mom", destination: "/admin/wam/arsip-mom", permanent: true },
      // Wellbeing moved to /wlm (WLM, the programme's name, 18 Nov 2026); older links keep working.
      { source: "/wellbeing", destination: "/wlm", permanent: false },
      { source: "/wellbeing/:path*", destination: "/wlm/:path*", permanent: false },
      { source: "/admin/wellbeing", destination: "/admin/wlm", permanent: false },
      { source: "/admin/wellbeing/:path*", destination: "/admin/wlm/:path*", permanent: false },
      // Main WAM's admin left Admin Pra WAM for its own door, Admin WAM 2026 (20 Nov 2026, KONTRAK §15); old links
      // land there and are checked there (the wam_acara right).
      { source: "/admin/wam/main", destination: "/admin/wam2026", permanent: false },
      { source: "/admin/wam/main/:path*", destination: "/admin/wam2026/:path*", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ] },
      // WG Coffee's service worker sits at /coffee/sw.js, which by default may only control /coffee/…; the app's first
      // page is /coffee itself, so the worker is allowed that one address above its folder (26 Nov 2026, audit F2-04).
      { source: "/coffee/sw.js", headers: [{ key: "Service-Worker-Allowed", value: "/coffee" }, { key: "Cache-Control", value: "no-cache, max-age=0" }] },
      { source: "/e/:slug/i/:token", headers: personalHeaders },
      // The photographers' upload link (keputusan 43) carries a secret in the address: no referrer, no cache, no index.
      { source: "/wam2026/fotografer/:link", headers: personalHeaders },
      { source: "/fotografer/:link", headers: personalHeaders },
      { source: "/up/:token", headers: personalHeaders },
      { source: "/unggah-foto/:token", headers: personalHeaders },
      { source: "/e/:slug/i/:token/tiket", headers: personalHeaders },
      { source: "/e/:slug/i/:token/terima-kasih", headers: personalHeaders },
      { source: "/:code([A-Za-z2-9]{6})/:token([a-z2-9]{8})", headers: personalHeaders },
      { source: "/:code([A-Za-z2-9]{6})/:token([a-z2-9]{8})/tiket", headers: personalHeaders },
      { source: "/:code([A-Za-z2-9]{6})/:token([a-z2-9]{8})/terima-kasih", headers: personalHeaders },
      { source: "/welcome/:slug/:token", headers: personalHeaders },
      { source: "/welcome/:slug/:token/:path*", headers: personalHeaders },
      { source: "/wam/check-in/:token", headers: personalHeaders },
      { source: "/wam/absen/:token", headers: personalHeaders },
      { source: "/wam2026/absen/:token", headers: personalHeaders },
      { source: "/kuis/:key", headers: personalHeaders },
      { source: "/layar/:key/:game", headers: personalHeaders },
      // The door check-in (admin), Admin HR office points, WAM attendance scanner, and WAM 2026
      // missions share camera and self-origin geolocation across SPA transitions.
      { source: "/admin", headers: faceAndPlace },
      { source: "/admin/:path*", headers: faceAndPlace },
      { source: "/wam", headers: faceAndPlace },
      { source: "/wam/:path*", headers: faceAndPlace },
      // WAM 2026 (the event app, 21 Nov 2026): camera for Momen and Misi, location for the Misi place check.
      { source: "/wam2026", headers: faceAndPlace },
      { source: "/wam2026/:path*", headers: faceAndPlace },
      { source: "/people", headers: faceAndPlace },
      { source: "/people/:path*", headers: faceAndPlace },
      // Development calibration of the face check and the clock-in layout (404 in production).
      { source: "/dev-preview/wajah", headers: faceAndPlace },
      { source: "/dev-preview/absen", headers: faceAndPlace },
      { source: "/admin/hero-preview", headers: sameOriginFrame },
      { source: "/admin/pratinjau-langsung", headers: sameOriginFrame },
      // Development twin of the editor preview (404 in production).
      { source: "/dev-preview/pratinjau-langsung", headers: sameOriginFrame },
      // The editor options preview frames this sample guest page (404 in production).
      { source: "/dev-preview/welcome", headers: sameOriginFrame },
      // Christmas Tree Lighting: the TV board is shown live inside Admin → Christmas Tree Lighting (the dev twin is 404 in production).
      { source: "/admin/wam/treelight/tv", headers: sameOriginFrame },
      // /portrait shows these turned upright in a frame on this site (11 Dec 2026).
      { source: "/up/:slug/wall", headers: sameOriginFrame },
      { source: "/tv/:path*", headers: sameOriginFrame },
      { source: "/screen/:slug", headers: sameOriginFrame },
      { source: "/dev-preview/treelight", headers: sameOriginFrame },
    ];
  },
};
export default config;
