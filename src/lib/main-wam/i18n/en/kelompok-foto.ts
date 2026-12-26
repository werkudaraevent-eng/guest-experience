import type { idKelompokFoto } from "../id/kelompok-foto";

/* Group photo (24 Dec 2026): the same keys as id/kelompok-foto.ts, in English. */
export const enKelompokFoto: Record<keyof typeof idKelompokFoto, string> = {
  "kelompokFoto.alt": "Group photo of {name}",
  "kelompokFoto.empty": "No group photo yet",
  "kelompokFoto.standard": "Standard picture, until the team adds its photo",
  "kelompokFoto.standardAlt": "Standard picture of team {name}",
  "kelompokFoto.add": "Add a group photo",
  "kelompokFoto.change": "Change group photo",
  "kelompokFoto.left": "{n, plural, one {# change left} other {# changes left}}",
  "kelompokFoto.used": "Changed {max} times, ask the committee",
  "kelompokFoto.waiting": "The group photo is waiting for a system update.",
  "kelompokFoto.sheet.title": "Group photo",
  "kelompokFoto.sheet.lead": "One photo for the whole team. Your group can add or change it at most {max} times. After that, only the committee can change it.",
  "kelompokFoto.sheet.last": "This is your group's last change. Pick the photo you like best.",
  "kelompokFoto.sheet.pick": "Choose a photo",
  "kelompokFoto.sheet.pickOther": "Choose another photo",
  "kelompokFoto.sheet.save": "Use this photo",
  "kelompokFoto.sheet.preview": "Group photo preview",
  "kelompokFoto.preparing": "Preparing the photo",
  "kelompokFoto.uploading": "Uploading {pct}%",
  "kelompokFoto.saving": "Saving the photo",
  "kelompokFoto.saved": "Group photo set",
  "srv.kelompokFoto.limit": "The group photo has already been changed 2 times. Ask the committee to change it.",
  "srv.kelompokFoto.notMember": "Only members of this group can change its photo.",
  "srv.kelompokFoto.storage": "Group photo storage is not set up yet. Contact the WAM admin.",
  "srv.kelompokFoto.notJpeg": "The file is not a JPEG photo. Choose the group photo again.",
};
