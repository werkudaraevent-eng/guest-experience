import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SessionGroup } from "./SessionGroup";

afterEach(cleanup);

describe("Kelompokmu on Detail sesi", () => {
  it("says the group comes soon before Umumkan, with the dresscode and the Wishing Corner button", () => {
    render(<SessionGroup view={{ announced: false, dresscode: "Merah", album: "ctl", group: null }} />);
    expect(screen.getByRole("heading", { name: "Kelompok segera diumumkan" })).toBeTruthy();
    expect(screen.getByText("Merah")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Kirim harapan/ }).getAttribute("href")).toBe("/up/ctl");
  });
  it("shows the group, its jobdesk, its own dresscode and its people, marking the reader", () => {
    render(<SessionGroup view={{ announced: true, dresscode: "Merah", album: "", group: { name: "Kelompok Bintang", jobdesk: "Menghias pohon", dresscode: "Hijau", members: [{ name: "Rani", photo: null, me: false }, { name: "Bima", photo: null, me: true }] } }} />);
    expect(screen.getByRole("heading", { name: "Kelompok Bintang" })).toBeTruthy();
    expect(screen.getByText("Menghias pohon")).toBeTruthy();
    expect(screen.getByText("Hijau")).toBeTruthy();
    expect(screen.queryByText("Merah")).toBeNull();
    expect(screen.getByText("kamu")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Kirim harapan/ })).toBeNull();
  });
  it("tells someone left out after Umumkan to ask the panitia", () => {
    render(<SessionGroup view={{ announced: true, dresscode: "", album: "ctl", group: null }} />);
    expect(screen.getByRole("heading", { name: "Kamu belum masuk kelompok" })).toBeTruthy();
  });
  it("sets a jobdesk out as roles with their duties", () => {
    render(<SessionGroup view={{ announced: true, dresscode: "", album: "", group: { name: "Kelompok 1", jobdesk: "Bagi peran: 3 orang.\n\nGuest Relation:\n• Menyambut tamu.\n• Mendampingi tamu.", dresscode: "", members: [] } }} />);
    expect(screen.getByText("Bagi peran: 3 orang.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 4, name: "Guest Relation" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map(item => item.textContent)).toEqual(["Menyambut tamu.", "Mendampingi tamu."]);
  });
});
