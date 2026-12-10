import { expect, it } from "vitest";
import { isTemplateKind, playlistOf, tvItemKinds, TV_EVENT_PHOTOS } from "./tv";

it("knows the Foto acara template and keeps it to one row", () => {
  expect(tvItemKinds).toContain("foto_acara");
  expect(isTemplateKind("foto_acara")).toBe(true);
  expect(TV_EVENT_PHOTOS).toEqual({ days: 14, most: 100 });
});

it("plays one picture per event photo at the row's own seconds, and passes over the row with none", () => {
  const feed = { settings: { mode: "bergilir" }, slides: [], playlist: [{ id: "row1", kind: "foto_acara", title: "", body: "", seconds: 9 }], eventPhotos: [{ id: "p1", src: "/api/tv/foto-acara/p1", caption: "Kunjungan A" }, { id: "p2", src: "/api/tv/foto-acara/p2", caption: "B" }] };
  const items = playlistOf(feed as never);
  expect(items).toHaveLength(2);
  expect(items[0]).toMatchObject({ kind: "gambar", seconds: 9, slide: { id: "p1", title: "Kunjungan A", src: "/api/tv/foto-acara/p1" } });
  expect(playlistOf({ ...feed, eventPhotos: [] } as never)).toHaveLength(0);
});
