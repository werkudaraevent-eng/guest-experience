/*
 * Who is signed in to Hosting (9 Dec 2026): the one employee account, the same as WAM, Booking, WG People and
 * Coffee. The server sends the profile as the account holds it (Data karyawan and the profile photo), so
 * Akun shows each person's own, never a made-up one. Pure, so the server and the app share it.
 */
export type HostingProfile = {
  /** Full name as in Data karyawan; the name on the visits this person makes. */
  name: string;
  /** What people call them ("Dita"); empty when none is kept. */
  nickname: string;
  /** App address of the profile photo, or null (initials are shown). */
  photo: string | null;
  position: string;
  department: string;
};

/** The name the home greets: the nickname when there is one, else the first word of the full name. */
export const callName = (profile: Pick<HostingProfile, "name"> & { nickname?: string | null }) => profile.nickname?.trim() || profile.name.trim().split(/\s+/)[0] || "";

/** The prototype's person, when nobody is signed in. */
export const prototypeProfile = (name: string, position = ""): HostingProfile => ({ name, nickname: "", photo: null, position, department: "" });
