import { describe, expect, it, vi } from "vitest";
import { sampleVisits, type Visit } from "@/lib/hosting/visit";

vi.mock("server-only", () => ({}));
const { hostingWelcomes } = await import("./tv-welcome");

/* Hosting's visits on the lobby TV: welcomed from 30 minutes before, thanked for the hour after. */
const at = (hhmm: string, day = "2026-12-10") => new Date(`${day}T${hhmm}:00+07:00`);
const base = (): Visit => ({ ...sampleVisits()[0], date: "2026-12-10", time: "10:00", endTime: "12:00", mode: "orang", company: "PT Maju Bersama", tv: undefined });

describe("a visit on the lobby TV", () => {
  it("is welcomed from 30 minutes before its start to its end", () => {
    const visit = base();
    expect(hostingWelcomes([visit], at("09:29"))).toEqual([]);
    const [welcome] = hostingWelcomes([visit], at("09:30"));
    // The name, then the company under it; no hours and no place (10 Dec 2026).
    expect(welcome).toMatchObject({ id: `hosting-${visit.id}`, greeting: "Selamat datang di Werkudara", hours: "", place: "", note: "PT Maju Bersama" });
    expect(hostingWelcomes([visit], at("12:00"))).toHaveLength(1);
  });
  it("is thanked for the hour after its end, with the words typed for it", () => {
    const visit = { ...base(), tv: { thanks: "Sampai jumpa lagi." } };
    const [thanks] = hostingWelcomes([visit], at("12:01"));
    expect(thanks).toMatchObject({ id: `hosting-${visit.id}-terima-kasih`, greeting: "Terima kasih atas kunjungan Anda", note: "Sampai jumpa lagi.", hours: "", place: "", thanks: true, date: "10 Desember 2026" });
    expect(hostingWelcomes([visit], at("13:00"))).toHaveLength(1);
    expect(hostingWelcomes([visit], at("13:01"))).toEqual([]);
  });
  it("thanks for as long as was set, and not at all when turned off", () => {
    const short = { ...base(), tv: { thanksMin: 30 } };
    expect(hostingWelcomes([short], at("12:30"))).toHaveLength(1);
    expect(hostingWelcomes([short], at("12:31"))).toEqual([]);
    // At most an hour (12 Dec 2026): a longer length stored before stops after the hour.
    const long = { ...base(), tv: { thanksMin: 180 } };
    expect(hostingWelcomes([long], at("13:00"))).toHaveLength(1);
    expect(hostingWelcomes([long], at("13:01"))).toEqual([]);
    const off = { ...base(), tv: { thanksOn: false } };
    expect(hostingWelcomes([off], at("12:00"))).toHaveLength(1);
    expect(hostingWelcomes([off], at("12:01"))).toEqual([]);
  });
  it("runs two hours when no end time is given, and only on its own day (WIB)", () => {
    const visit = { ...base(), endTime: "" };
    expect(hostingWelcomes([visit], at("12:00"))[0].id).toBe(`hosting-${visit.id}`);
    expect(hostingWelcomes([visit], at("12:01"))[0].id).toMatch(/terima-kasih$/);
    expect(hostingWelcomes([visit], at("10:30", "2026-12-11"))).toEqual([]);
    // 02:00 UTC on the 10th is 09:00 WIB: still before the window, not a day earlier or later.
    expect(hostingWelcomes([visit], new Date("2026-12-10T02:45:00Z"))).toHaveLength(1);
  });
  it("uses its own name, line, design and photo, and shows nothing else of the visit", () => {
    const visit = { ...base(), purpose: "Rahasia", tv: { name: "Tim PT Maju", note: "Selamat bergabung", design: "foto" as const, photo: "/foto/kantor.jpg" } };
    const [welcome] = hostingWelcomes([visit], at("10:00"));
    expect(welcome).toMatchObject({ name: "Tim PT Maju", note: "Selamat bergabung", design: "foto", image: "/foto/kantor.jpg" });
    const text = JSON.stringify(welcome);
    for (const secret of ["Rahasia", "0812", visit.guests[0].phone]) expect(text).not.toContain(secret);
    // No design picked: the playlist row's own design stays.
    expect("design" in hostingWelcomes([base()], at("10:00"))[0]).toBe(false);
  });
  it("carries the signage card to the welcome and to the thanks, and nothing for the classic card", () => {
    const photos = [{ src: "/a.jpg", x: 40, y: 30 }, { src: "/b.jpg", x: 60, y: 50 }];
    const visit = { ...base(), tv: { theme: "casual" as const, layout: "kolase2" as const, photos } };
    expect(hostingWelcomes([visit], at("10:00"))[0]).toMatchObject({ card: { theme: "casual", layout: "kolase2", photos } });
    // The thanks on a signage card keeps the company line apart from its message.
    expect(hostingWelcomes([visit], at("12:30"))[0]).toMatchObject({ thanks: true, company: "PT Maju Bersama", card: { theme: "casual", layout: "kolase2", photos } });
    expect("company" in hostingWelcomes([base()], at("12:30"))[0]).toBe(false);
    expect("card" in hostingWelcomes([base()], at("10:00"))[0]).toBe(false);
  });
  it("lists the earliest visit first", () => {
    const later = { ...base(), id: "later", time: "10:30", endTime: "11:30" };
    const earlier = { ...base(), id: "earlier", time: "10:00", endTime: "11:00" };
    expect(hostingWelcomes([later, earlier], at("10:10")).map(item => item.id)).toEqual(["hosting-earlier", "hosting-later"]);
  });
});
