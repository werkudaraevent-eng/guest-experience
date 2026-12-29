import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { noteChange } from "@/lib/main-wam/changes";
import { BACK_REFRESH_AFTER_MS, KEEP_FOR_MS, KeepScreen, KeptScreens, ScreenLoading, useForgetScreens } from "./KeptScreens";

const nav = vi.hoisted(() => ({ pathname: "/wam2026", search: "", refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ refresh: nav.refresh }),
}));

const scrollTo = vi.fn();
beforeEach(() => { nav.refresh.mockClear(); scrollTo.mockClear(); vi.stubGlobal("scrollTo", scrollTo); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const mounts = vi.fn();
/** A screen with something of its own (a filter picked), so a second mount can be told from an update. */
function Screen({ text }: { text: string }) {
  const [picked, setPicked] = useState(false);
  useEffect(() => { mounts(); }, []);
  return <button type="button" onClick={() => setPicked(true)}>{text}{picked ? " (dipilih)" : ""}</button>;
}

/** What Next draws in the frame: the loading state of an address, then its page (keyed by address, as segments are). */
function app(lang = "id") {
  const frame = (child: ReactNode, inLang = lang) => <KeptScreens lang={inLang}>{child}</KeptScreens>;
  const view = render(frame(null));
  const at = (address: string) => { [nav.pathname, nav.search = ""] = address.split("?"); };
  return {
    loading: (address: string) => { at(address); view.rerender(frame(<ScreenLoading key={`l${address}`}><p>Memuat</p></ScreenLoading>)); },
    page: (address: string, node: ReactNode, inLang = lang, freshFor?: number) => { at(address); view.rerender(frame(<KeepScreen key={`p${address}`} freshFor={freshFor}>{node}</KeepScreen>, inLang)); },
    visit(address: string, node: ReactNode) { this.loading(address); this.page(address, node); },
  };
}

describe("KeptScreens", () => {
  it("shows the skeleton on the first visit only, then the screen as last seen until the server answers", () => {
    const it = app();
    it.loading("/wam2026/agenda");
    expect(screen.getByText("Memuat")).toBeTruthy();
    it.page("/wam2026/agenda", <Screen text="Agenda v1" />);
    expect(screen.getByText("Agenda v1")).toBeTruthy();
    it.loading("/wam2026/saya");
    expect(screen.getByText("Memuat")).toBeTruthy();
    expect(screen.queryByText("Agenda v1")).toBeNull();
    it.page("/wam2026/saya", <Screen text="Saya" />);

    it.loading("/wam2026/agenda");
    expect(screen.queryByText("Memuat")).toBeNull();
    expect(screen.getByText("Agenda v1")).toBeTruthy();
    it.page("/wam2026/agenda", <Screen text="Agenda v2" />);
    expect(screen.getByText("Agenda v2")).toBeTruthy();
    expect(screen.queryByText("Agenda v1")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("changes the screen in place: what the person did meanwhile stays, and nothing is drawn anew", () => {
    const it = app();
    it.visit("/wam2026/agenda", <Screen text="v1" />);
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    it.loading("/wam2026/agenda");
    fireEvent.click(screen.getByText("v1"));
    mounts.mockClear();
    it.page("/wam2026/agenda", <Screen text="v2" />);
    expect(screen.getByText("v2 (dipilih)")).toBeTruthy();
    expect(mounts).not.toHaveBeenCalled();
  });

  it("keeps each address apart, the days of Agenda too", () => {
    const it = app();
    it.visit("/wam2026/agenda?hari=1", <Screen text="Hari 1" />);
    it.loading("/wam2026/agenda?hari=2");
    expect(screen.getByText("Memuat")).toBeTruthy();
    expect(screen.queryByText("Hari 1")).toBeNull();
  });

  it("opens a kept screen at its top, once; a day of Agenda and Back keep the scroll", () => {
    const it = app();
    it.visit("/wam2026/agenda", <Screen text="Agenda" />);
    it.visit("/wam2026/agenda?hari=1", <Screen text="Hari 1" />);
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    expect(scrollTo).not.toHaveBeenCalled();
    it.visit("/wam2026/agenda", <Screen text="Agenda v2" />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    it.visit("/wam2026/agenda?hari=1", <Screen text="Hari 1 v2" />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    act(() => { window.dispatchEvent(new PopStateEvent("popstate")); });
    it.visit("/wam2026/saya", <Screen text="Saya v2" />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    it.visit("/wam2026/agenda", <Screen text="Agenda v3" />);
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it("asks the server again on Back to a screen left a while ago, and never puts an older answer over a newer one", () => {
    const it = app();
    const old = <Screen text="v1" />;
    it.visit("/wam2026", old);
    it.visit("/wam2026/agenda", <Screen text="Agenda" />);
    it.visit("/wam2026", <Screen text="v2" />);
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    expect(nav.refresh).not.toHaveBeenCalled();
    it.page("/wam2026", old);
    expect(screen.getByText("v2")).toBeTruthy();
    expect(screen.queryByText("v1")).toBeNull();
    expect(nav.refresh).not.toHaveBeenCalled();
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + BACK_REFRESH_AFTER_MS);
    it.page("/wam2026", old);
    expect(screen.getByText("v2")).toBeTruthy();
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("lets copies go when they are old, when the language changes, and when asked", () => {
    const it = app();
    it.visit("/wam2026/agenda", <Screen text="Agenda" />);
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + KEEP_FOR_MS + 1);
    it.loading("/wam2026/agenda");
    expect(screen.getByText("Memuat")).toBeTruthy();
    clock.mockRestore();

    it.page("/wam2026/saya", <Screen text="Me" />, "en");
    it.loading("/wam2026/agenda");
    expect(screen.getByText("Memuat")).toBeTruthy();

    function Forget() { const forget = useForgetScreens(); return <button type="button" onClick={forget}>Lupakan</button>; }
    it.visit("/wam2026/agenda", <Screen text="Agenda" />);
    it.visit("/wam2026/saya", <Forget />);
    act(() => { fireEvent.click(screen.getByText("Lupakan")); });
    it.loading("/wam2026/agenda");
    expect(screen.getByText("Memuat")).toBeTruthy();
  });

  it("a copy that cannot be drawn gives way to its page", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let broken = false;
    const Fragile = ({ text }: { text: string }) => { if (broken) throw new Error("rusak"); return <p>{text}</p>; };
    const it = app();
    it.visit("/wam2026/agenda", <Fragile text="v1" />);
    it.visit("/wam2026/saya", <Screen text="Saya" />);
    broken = true;
    it.loading("/wam2026/agenda");
    expect(screen.getByText("Memuat")).toBeTruthy();
    broken = false;
    it.page("/wam2026/agenda", <Fragile text="v2" />);
    expect(screen.getByText("v2")).toBeTruthy();
  });

  it("draws the screen itself without a frame around it (previews)", () => {
    render(<KeepScreen><p>Isi</p></KeepScreen>);
    expect(screen.getByText("Isi")).toBeTruthy();
  });

  describe("shown again without asking the server (unstable_dynamicStaleTime)", () => {
    const FIVE = 5 * 60_000;
    /** The answer Next hands again: the very same element. */
    const saya = <Screen text="Saya" />;
    const open = (view: ReturnType<typeof app>, node: ReactNode) => view.page("/wam2026/saya", node, "id", FIVE);
    beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() + 60_000); });
    afterEach(() => { vi.useRealTimers(); });

    it("asks nothing within the page's own time, and again after it", () => {
      const view = app();
      open(view, saya);
      view.visit("/wam2026/agenda", <Screen text="Agenda" />);
      vi.setSystemTime(Date.now() + FIVE - 1);
      open(view, saya);
      expect(nav.refresh).not.toHaveBeenCalled();
      view.visit("/wam2026/agenda", <Screen text="Agenda 2" />);
      vi.setSystemTime(Date.now() + 1);
      open(view, saya);
      expect(nav.refresh).toHaveBeenCalledTimes(1);
    });

    it("asks at once when this phone saved something meanwhile (a photo), and not for a mere read", () => {
      const view = app();
      open(view, saya);
      view.visit("/wam2026/momen", <Screen text="Momen" />);
      vi.setSystemTime(Date.now() + 1_000);
      noteChange("GET"); noteChange();
      open(view, saya);
      expect(nav.refresh).not.toHaveBeenCalled();
      view.visit("/wam2026/momen", <Screen text="Momen 2" />);
      noteChange("POST");
      vi.setSystemTime(Date.now() + 1_000);
      open(view, saya);
      expect(nav.refresh).toHaveBeenCalledTimes(1);
    });
  });
});
