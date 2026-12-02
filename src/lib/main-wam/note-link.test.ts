import { describe, expect, it } from "vitest";
import { mainWamPath } from "@/lib/routes";
import { linkFromStore, linkToStore } from "./note-link";

const SESSION = "11111111-1111-4111-8111-111111111111";

describe("a note's link as the database keeps it", () => {
  it("is written in the form the old check accepts, whatever mainWamPath says", () => {
    const old = /^\/wam\/acara($|[/?#])/;
    for (const link of [mainWamPath.session(SESSION), mainWamPath.notifications, mainWamPath.home, `${mainWamPath.notifications}#kabar-1`, "/wam2026/agenda?hari=2", "/wam2026"]) {
      expect(old.test(linkToStore(link)), link).toBe(true);
    }
    expect(linkToStore("/wam2026/agenda/x")).toBe("/wam/acara/agenda/x");
    expect(linkToStore("/wam2026")).toBe("/wam/acara");
    expect(linkToStore("/wam2026?x=1")).toBe("/wam/acara?x=1");
    expect(linkToStore("/wam2026#a")).toBe("/wam/acara#a");
  });

  it("is read back as the app's own address, from either form (old rows, or a database that accepts both)", () => {
    expect(linkFromStore("/wam/acara/agenda/x")).toBe("/wam2026/agenda/x");
    expect(linkFromStore("/wam/acara")).toBe("/wam2026");
    expect(linkFromStore("/wam2026/agenda/x")).toBe("/wam2026/agenda/x");
    expect(linkFromStore("")).toBe("");
  });

  it("goes there and back unchanged, for every address the app writes", () => {
    for (const link of [mainWamPath.session(SESSION), mainWamPath.notifications, mainWamPath.missions, mainWamPath.home, `${mainWamPath.notifications}#kabar-${SESSION}`]) {
      expect(linkFromStore(linkToStore(link))).toBe(link);
    }
  });

  it("leaves alone what is not a Main WAM address, and addresses that only look like one", () => {
    for (const link of ["", "/wam/book", "/wam2026x", "/wam2026-lama/a", "/wam/acaraX", "https://example.com/wam2026"]) {
      expect(linkToStore(link)).toBe(link);
      expect(linkFromStore(link)).toBe(link);
    }
  });
});
