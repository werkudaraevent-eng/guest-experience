import { uploadNetwork } from "@/components/main-wam/fotografer/upload/api";
import { PortalUploader, type EngineDeps } from "@/components/main-wam/fotografer/upload/engine";
import { preparePhotographerPhoto } from "@/components/main-wam/fotografer/upload/prepare";
import { clientIdOf } from "@/lib/main-wam/fotografer/client-id";
import { mainWamApi } from "@/lib/routes";

/*
 * The team's uploader, one for the whole visit to the app: it keeps sending while the person opens another screen, and the
 * list is still there when they come back. Only closing or reloading the app stops it, so the browser asks first.
 */

const WORDS: Record<Parameters<EngineDeps["say"]>[0], string> = {
  cannotOpen: "Foto ini tidak bisa dibuka. Pilih foto lain.",
  noSignal: "Tidak ada sinyal.",
  refused: "Foto belum bisa disimpan.",
  tooOften: "Terlalu cepat. Menunggu sebentar.",
  invalidLink: "Kamu tidak punya akses unggah lagi.",
  tooBig: "Foto terlalu besar.",
};

let current: { person: string; uploader: PortalUploader } | null = null;

const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };

/** The uploader of this person on this phone, or null on the server. */
export function teamUploader(person: string): PortalUploader | null {
  if (typeof window === "undefined") return null;
  if (current?.person === person) return current.uploader;
  const uploader = new PortalUploader({
    ...uploadNetwork(mainWamApi.fieldUpload, mainWamApi.fieldUploadConfirm), prepare: preparePhotographerPhoto, clientId: clientIdOf,
    // The phone remembers nothing: a photo taken back may be sent again, and the server keeps the same file once anyway.
    ledger: { has: () => false, add: () => undefined, size: () => 0 },
    preview: { create: blob => URL.createObjectURL(blob), revoke: url => URL.revokeObjectURL(url) }, say: key => WORDS[key],
  });
  uploader.subscribe(() => {
    if (uploader.snapshot().active) window.addEventListener("beforeunload", warn);
    else window.removeEventListener("beforeunload", warn);
  });
  current = { person, uploader };
  return uploader;
}
