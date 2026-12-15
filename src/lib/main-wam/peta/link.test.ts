import { describe, expect, it } from "vitest";
import { HOTEL_DEFAULT } from "./geo";
import { directionsUrl, linkWords, parseMapsLink, safeMapsUrl } from "./link";

describe("the pasted Google Maps link is read only for coordinates", () => {
  it("reads the place's own point from !3d and !4d, before the map's centre", () => {
    const link = "https://www.google.com/maps/place/Pasar+Among+Tani/@-7.8832,112.5249,17z/data=!3m1!4b1!4m6!3m5!1s0x2e788:0x1!8m2!3d-7.88325!4d112.52495";
    expect(parseMapsLink(link)).toEqual({ status: "ok", lat: -7.88325, lng: 112.52495 });
  });
  it("reads @lat,lng", () => {
    expect(parseMapsLink("https://www.google.com/maps/@-7.8832,112.5249,17z")).toEqual({ status: "ok", lat: -7.8832, lng: 112.5249 });
  });
  it("reads ?q=lat,lng, also with the comma written %2C", () => {
    expect(parseMapsLink("https://www.google.com/maps?q=-7.8832,112.5249")).toEqual({ status: "ok", lat: -7.8832, lng: 112.5249 });
    expect(parseMapsLink("https://maps.google.com/?q=-7.8832%2C112.5249")).toEqual({ status: "ok", lat: -7.8832, lng: 112.5249 });
  });
  it("reads two plain numbers", () => {
    expect(parseMapsLink("-7.8832, 112.5249")).toEqual({ status: "ok", lat: -7.8832, lng: 112.5249 });
  });
  it("asks for the long link when it is a short one", () => {
    expect(parseMapsLink("https://maps.app.goo.gl/AbCdEf123")).toEqual({ status: "pendek" });
    expect(parseMapsLink("https://goo.gl/maps/xyz")).toEqual({ status: "pendek" });
    expect(linkWords.pendek).toContain("tautan panjang");
  });
  it("says what is missing: empty, no coordinates, impossible coordinates", () => {
    expect(parseMapsLink("   ")).toEqual({ status: "kosong" });
    expect(parseMapsLink("https://www.google.com/maps/place/Pasar+Among+Tani")).toEqual({ status: "tidak" });
    expect(parseMapsLink("https://www.google.com/maps/@95.5,112.5249,17z")).toEqual({ status: "tidak" });
  });
});

describe("Arah opens Google Maps with the official link", () => {
  it("goes by coordinates on foot, with no key", () => {
    expect(directionsUrl({ lat: -7.885671, lng: 112.5213524 })).toBe("https://www.google.com/maps/dir/?api=1&destination=-7.885671,112.5213524&travelmode=walking");
  });
  it("prefers the coordinates when a target has a name too", () => {
    expect(directionsUrl(HOTEL_DEFAULT, "walking")).toContain("destination=-7.885671,112.5213524");
  });
  it("goes by name, by car, for a place outside the map", () => {
    expect(directionsUrl({ name: "Stasiun Malang Kota Baru" }, "driving")).toBe("https://www.google.com/maps/dir/?api=1&destination=Stasiun%20Malang%20Kota%20Baru&travelmode=driving");
  });
  it("shows a place's own Maps page only when it is a plain https Google Maps link", () => {
    expect(safeMapsUrl("https://www.google.com/maps/place/Pasar")).toBe("https://www.google.com/maps/place/Pasar");
    expect(safeMapsUrl("http://www.google.com/maps/place/Pasar")).toBeNull();
    expect(safeMapsUrl("https://evil.example/maps/place/Pasar")).toBeNull();
    expect(safeMapsUrl("javascript:alert(1)")).toBeNull();
    expect(safeMapsUrl(null)).toBeNull();
  });
});
