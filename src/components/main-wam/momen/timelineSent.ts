/*
 * The posts just sent, handed from the camera to the Timeline it goes back to (owner, 30 Dec 2026: after every upload, back to
 * the Timeline, already current). Kept in memory only, by the phone's own id: the server's id comes when the upload is done.
 */
let sent: readonly string[] = [];
/** The Timeline last on screen showed every session, so a new post is in it. */
let whole = false;
const listeners = new Set<(clientIds: readonly string[]) => void>();

export const timelineSent = {
  tell: (clientIds: readonly string[]) => { sent = [...sent, ...clientIds]; },
  get: () => sent,
  clear: () => { sent = []; },
  /** Batalkan (the toast outlives the camera): the Timeline takes them off at once. */
  cancelled: (clientIds: readonly string[]) => {
    sent = sent.filter(id => !clientIds.includes(id));
    listeners.forEach(listener => listener(clientIds));
  },
  onCancelled: (listener: (clientIds: readonly string[]) => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  opened: (everySession: boolean) => { whole = everySession; },
  showsAll: () => whole,
};
