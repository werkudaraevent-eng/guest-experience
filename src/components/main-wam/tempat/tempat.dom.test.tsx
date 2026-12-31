import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Venue } from "@/lib/main-wam/tempat";
import { VenueCard } from "./VenueCard";

vi.mock("next/link", () => ({ useLinkStatus: () => ({ pending: false }), default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
afterEach(cleanup);

const photo = (n: number) => ({ src: `/foto-${n}.jpg`, caption: `Keterangan ${n}`, credit: n === 1 ? "Rani, CC BY 4.0" : null, width: 800, height: 600 });
const venue: Venue = { id: "taman", name: "Taman Contoh", address: "Jl. Contoh 1", mapPlaceId: null, aliases: [], about: "Taman di tengah kota.", reason: "Dekat dari hotel.", facts: [{ label: "Masuk", value: "Gratis" }], photos: [photo(1), photo(2)] };
const openSheet = () => { fireEvent.click(screen.getByRole("button", { name: /Lihat detail tempat/ })); return screen.getByRole("dialog", { name: "Taman Contoh" }); };

describe("a venue", () => {
  it("opens its sheet: every photo with its caption and credit, the description, why, the facts and the way there", () => {
    render(<VenueCard venue={venue} />);
    const sheet = within(openSheet());
    for (const words of ["Keterangan 1", "Foto: Rani, CC BY 4.0", "Keterangan 2", "Taman di tengah kota.", "Dekat dari hotel.", "Jl. Contoh 1", "Gratis"]) expect(sheet.getByText(words)).toBeTruthy();
    expect(sheet.getByRole("link", { name: /Arah ke Taman Contoh/ }).getAttribute("href")).toContain(encodeURIComponent("Taman Contoh, Jl. Contoh 1"));
  });
  it("enlarges the photo that is tapped, and closing it keeps the sheet", () => {
    render(<VenueCard venue={venue} />);
    openSheet();
    fireEvent.click(screen.getByRole("button", { name: "Perbesar foto: Keterangan 2" }));
    const zoom = screen.getByRole("dialog", { name: "Keterangan 2" });
    expect(within(zoom).getByRole("img", { name: "Keterangan 2" }).getAttribute("src")).toBe("/foto-2.jpg");
    fireEvent.keyDown(zoom, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Keterangan 2" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Taman Contoh" })).toBeTruthy();
  });
  it("leaves out a photo that does not arrive", () => {
    const { container } = render(<VenueCard venue={venue} />);
    fireEvent.error(container.querySelector("img")!);
    const sheet = within(openSheet());
    expect(sheet.queryByText("Keterangan 1")).toBeNull();
    expect(sheet.getByText("Keterangan 2")).toBeTruthy();
  });
  it("works without any photo", () => {
    render(<VenueCard venue={{ ...venue, photos: [] }} />);
    const sheet = within(openSheet());
    expect(sheet.queryByRole("list")).toBeNull();
    expect(sheet.getByText("Dekat dari hotel.")).toBeTruthy();
  });
});
