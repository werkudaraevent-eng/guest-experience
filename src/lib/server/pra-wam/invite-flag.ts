import "server-only";

/** The flag that makes a session an invitation (pw_sessions.invite, migration 202612140001, 14 Des 2026). */
export const INVITE_MIGRATION = "202612140001_wam_invitation.sql";
export const isInviteColumnMissing = (error: { code?: string; message?: string }) =>
  ["42703", "PGRST204"].includes(error.code ?? "") && /invite/.test(error.message ?? "");
