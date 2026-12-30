import { LOCK_GAMES, type LockConfig } from "@/lib/main-wam/kunci";

/** Stands in for ./kunci in tests of what a game does once it is open: vi.mock("./kunci", async () => (await import("./kunci.test-helper")).openLocks()). */
export const openLocks = () => ({
  lockOf: async () => ({ open: true, guide: false }), gameIsOpen: async () => true, refuseLocked: async () => undefined, refuseControlWhileLocked: async () => undefined,
});

/** Every game opened by the panitia just now, as settings hold it: for tests that go through the real requireGameApi. */
export const allOpened = (): { kunci: LockConfig } => ({ kunci: Object.fromEntries(LOCK_GAMES.map(game => [game, { state: "buka", at: new Date().toISOString() }])) });
