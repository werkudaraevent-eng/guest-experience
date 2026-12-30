/*
 * How many screens deep the in-app trail is (the shell keeps it, MainWamShell). A screen that closes
 * itself (a sheet with its own address, Detail sesi) goes back when there is something to go back to
 * inside the app, and replaces itself with its parent when it was opened from outside (a notification,
 * a QR), so closing never leaves the app.
 */
let trail: string[] = [];
/** The shell's own list of the paths behind the screen, the one on screen last. */
export const setTrail = (paths: string[]) => { trail = paths; };
export const hasTrail = () => trail.length >= 2;
/** The path Back leads to inside the app. */
export const screenBehind = (): string | null => trail[trail.length - 2] ?? null;
/** The screen on top is about to be replaced (router.replace) by another one: Back will not meet it. */
export const leaveTrail = () => { trail.pop(); };
