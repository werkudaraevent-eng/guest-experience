import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamViewer } from "@/lib/main-wam/types";

/*
 * Navigator WAM (23 Dec 2026) on Beranda and Saya, read from what the pages hand their screens (no database):
 * a Navigator gets the shortcuts in Misi's place and no misi, klasemen, mozaik or voting card; Saya shows
 * "Navigator WAM" where the job title goes and reads no points. A participant keeps everything. Fake names only.
 */

const state = vi.hoisted(() => ({ viewer: null as unknown as MainWamViewer, card: null as unknown, standings: 0 }));
const stub = (name: string) => ({ [name]: () => null });

vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamPage: async () => ({ viewer: state.viewer, settings: { modules: { mozaik: true, kuis: false, karbon: true, peta: true, misi: true }, moduleConfig: {} } }),
}));
vi.mock("@/lib/server/main-wam/lang", () => ({ readLang: async () => "id" }));
vi.mock("@/lib/server/main-wam/misi/read", () => ({ missionSettings: async () => ({ leaderboardOpen: true }), pointTotals: vi.fn(async () => ({ migrated: true, data: new Map([["p1", { points: 120 }]]) })) }));
vi.mock("@/lib/server/main-wam/klasemen", () => ({ groupStandings: async () => { state.standings += 1; return []; } }));
vi.mock("@/lib/server/main-wam/kuis/alias", () => ({ ownCard: async () => ({ alias: null, card: null }) }));
vi.mock("@/lib/server/main-wam/peserta/home", () => ({
  loadHome: async () => ({ migrated: true, now: { kind: "kosong" }, session: null, card: state.card, refreshAt: null, serverNow: "2027-01-05T00:00:00Z", failed: false }),
}));
vi.mock("@/components/main-wam/peserta/beranda/BerandaScreen", () => stub("BerandaScreen"));
vi.mock("@/components/main-wam/peserta/saya/SayaScreen", () => stub("SayaScreen"));
vi.mock("@/components/main-wam/modul/SessionModule", () => stub("SessionAbsen"));
vi.mock("@/components/main-wam/momen/BerandaMomen", () => stub("BerandaMomen"));
vi.mock("@/components/main-wam/momen/BerandaMozaik", () => stub("BerandaMozaik"));
vi.mock("@/components/main-wam/peta/BerandaPeta", () => stub("BerandaPeta"));
vi.mock("@/components/main-wam/peserta/klasemen/BerandaKlasemen", () => stub("BerandaKlasemen"));
vi.mock("@/components/main-wam/peserta/karbon/BerandaCarbon", () => stub("BerandaCarbon"));

const { default: HomePage } = await import("./page");
const { default: SayaPage } = await import("./saya/page");
const { NavigatorShortcuts } = await import("@/components/main-wam/peserta/beranda/NavigatorShortcuts");
const { pointTotals } = await import("@/lib/server/main-wam/misi/read");

const person = (position: string): MainWamViewer => ({ id: "p1", name: "Rani", fullName: "Rani Contoh", department: "CoE", position, photo: null, roles: [], tester: false, group: null, room: null });
type Slots = Record<string, ReactNode>;
type HomeProps = { slots: Slots; data: { card: unknown } };
/** What the page wraps in KeepScreen (the frame keeps it for the next visit). */
const inKeep = (root: ReactNode) => (root as ReactElement<{ children: ReactNode }>).props.children;
/** Beranda's page returns Moxy's button (when ready) beside BerandaScreen: the element that carries the slots. */
const slotsOf = async () => {
  const root = inKeep(await HomePage()) as ReactElement<{ children?: ReactNode } & Partial<HomeProps>>;
  if (root.props.slots) return root.props as HomeProps;
  const kids = ([] as ReactNode[]).concat(root.props.children ?? []);
  return (kids.find(kid => !!(kid as ReactElement<Partial<HomeProps>> | null)?.props?.slots) as ReactElement<HomeProps>).props;
};
const nameOf = (node: ReactNode) => ((node as ReactElement | null)?.type as { name?: string } | undefined)?.name ?? null;

beforeEach(() => { state.card = null; state.standings = 0; vi.mocked(pointTotals).mockClear(); });

/** The Mozaik is the lower part of the Momen card (owner, 26 Dec 2026). */
const mosaicOf = (momen: ReactNode) => (momen as ReactElement<{ mosaic: ReactNode }>).props.mosaic;

describe("Beranda", () => {
  it("a Navigator: the shortcuts in Misi's place; no misi, klasemen or mozaik; the standings are not read", async () => {
    state.viewer = person("Intern");
    const { slots } = await slotsOf();
    expect(nameOf(slots.navigator)).toBe(NavigatorShortcuts.name);
    expect(slots.misi).toBeUndefined();
    expect(slots.klasemen).toBeNull();
    expect(nameOf(slots.momen)).toBe("BerandaMomen");
    expect(mosaicOf(slots.momen)).toBeNull();
    expect(nameOf(slots.carbon)).toBe("BerandaCarbon");
    expect(state.standings).toBe(0);
  });

  it("a Navigator never gets the Awarding voting card; other contextual cards stay", async () => {
    state.viewer = person("Intern Finance");
    state.card = { kind: "voting", title: "Voting", sub: "", action: "Pilih", target: {} };
    expect((await slotsOf()).data.card).toBeNull();
    state.card = { kind: "pengumuman", id: "n1", title: "Kumpul di lobi", body: "", tone: "info" };
    expect((await slotsOf()).data.card).toMatchObject({ kind: "pengumuman" });
  });

  it("a participant keeps Klasemen and Mozaik, without a Misi card or Navigator shortcuts", async () => {
    state.viewer = person("Creative Designer");
    state.card = { kind: "voting", title: "Voting", sub: "", action: "Pilih", target: {} };
    const { slots, data } = await slotsOf();
    expect(slots.navigator).toBeNull();
    // The Misi card left Beranda (owner, 27 Dec 2026): Misi is opened from Saya.
    expect(slots.misi).toBeUndefined();
    expect(nameOf(slots.klasemen)).toBe("BerandaKlasemen");
    expect(nameOf(mosaicOf(slots.momen))).toBe("BerandaMozaik");
    expect(data.card).toMatchObject({ kind: "voting" });
    expect(state.standings).toBe(1);
  });
});

describe("Saya", () => {
  const propsOf = async () => (inKeep(await SayaPage()) as ReactElement<{ line: string; navigator: boolean; points: number | null }>).props;

  it("a Navigator: \"Navigator WAM\" where the job title goes, the navigator flag, and no points read", async () => {
    state.viewer = person("Intern");
    const props = await propsOf();
    expect(props.line).toBe("Navigator WAM - CoE");
    expect(props.navigator).toBe(true);
    expect(props.points).toBeNull();
    expect(pointTotals).not.toHaveBeenCalled();
  });

  it("a participant: their department and their points (the job title is left out, 24 Dec 2026)", async () => {
    state.viewer = person("Creative Designer");
    const props = await propsOf();
    expect(props.line).toBe("CoE");
    expect(props.navigator).toBe(false);
    expect(props.points).toBe(120);
  });
});
