import { AdminShell } from "@/components/admin/shared/AdminShell";
import { UpAdmin, type UpItem } from "@/components/up-admin/UpAdmin";
import type { Album } from "@/lib/up/album";

export const metadata = { title: "Pratinjau Admin Unggah foto" };

const photo = (seed: string, w: number, h: number) => `https://picsum.photos/seed/${seed}/${w}/${h}`;
const now = Date.parse("2026-12-11T11:30:00Z");
const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

const wishes: UpItem[] = [
  { id: "w1", hidden: false, name: "Rina · Finance", showName: true, message: "Semoga tahun depan kita makin kompak dan sehat semua.", createdAt: at(2), onTv: true, thumb: photo("ctl1", 480, 600), large: photo("ctl1", 1200, 1500), feedback: { senang: 5, dihargai: 5, manfaat: 4, berkesan: "Pizza making bareng anak-anak panti.", berikutnya: "Lebih lama waktunya." } },
  { id: "w2", hidden: false, name: "Tim Creative", showName: true, message: "Merry Christmas, Werkudara!", createdAt: at(5), onTv: true, thumb: photo("ctl2", 480, 600), large: photo("ctl2", 1500, 1000), feedback: { senang: 4, dihargai: 4, manfaat: 5, berkesan: "", berikutnya: "Ada sesi foto bersama." } },
  { id: "w3", hidden: false, name: "Budi · Event", showName: false, message: "Terima kasih untuk tahun yang luar biasa. Semoga keluarga kita semua diberi damai dan sukacita.", createdAt: at(9), onTv: false, thumb: null, large: null, feedback: { senang: 3, dihargai: null, manfaat: 4, berkesan: "Tree lighting-nya indah.", berikutnya: "" } },
  { id: "w4", hidden: false, name: "Sari", showName: true, message: "", createdAt: at(12), onTv: true, thumb: photo("ctl4", 480, 600), large: photo("ctl4", 1000, 1500) },
  { id: "w5", hidden: true, name: "Anonim", showName: true, message: "Pesan uji coba", createdAt: at(15), onTv: false, thumb: null, large: null },
  { id: "w6", hidden: false, name: "Dimas · IT", showName: true, message: "Semoga lampu pohon ini jadi awal tahun yang terang.", createdAt: at(21), onTv: true, thumb: photo("ctl6", 480, 600), large: photo("ctl6", 1500, 1000) },
  { id: "w7", hidden: false, name: "Maya · HR", showName: true, message: "Damai di hati, damai di bumi.", createdAt: at(28), onTv: false, thumb: null, large: null },
  { id: "w8", hidden: false, name: "Tim Takshaka", showName: true, message: "Salam hangat dari Bali!", createdAt: at(34), onTv: true, thumb: photo("ctl8", 480, 600), large: photo("ctl8", 1200, 1500) },
];
const albums: Album[] = [
  { id: "ctl", slug: "ctl", title: "A Thousand Wishes", tagline: "One Christmas, One Light", mode: "wish", active: true, hasPin: false, toTv: true,
    signTitle: "A Thousand Wishes", signLine: "Christmas Tree Lighting 2026", names: "choice", maxItems: 2000, closesAt: null, createdAt: at(600), used: wishes.length, cover: photo("ctl1", 480, 600), wishesAt: "2026-12-11T18:00:00+07:00", wallAlbumId: "doc" },
  { id: "doc", slug: "ctl-foto", title: "Foto Christmas Tree Lighting", tagline: "", mode: "photo", active: true, hasPin: true, toTv: false,
    signTitle: "", signLine: "", names: "never", maxItems: 2000, closesAt: null, createdAt: at(900), used: 0, cover: null },
];

/** Admin Unggah foto with sample albums and items (nothing is saved): to look at the layout without logging in. */
export default function UnggahFotoPreview() {
  return <AdminShell wide><UpAdmin initial={albums} origin="https://journey.werkudara.group" demo={{ ctl: wishes, doc: [] }} /></AdminShell>;
}
