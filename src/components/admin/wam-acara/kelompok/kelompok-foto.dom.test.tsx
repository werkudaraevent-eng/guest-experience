import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleKelompok, sampleKelompokPeople } from "@/lib/main-wam/admin/sample-kelompok";
import type { TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import { localApi, type TeamPhotos } from "./api";
import { KelompokAdmin } from "./KelompokAdmin";

/* Admin WAM 2026 -> Kelompok -> a kelompok's sheet: the team photo, the members' count, set, reset and remove; waiting before the migration. */

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
  URL.createObjectURL = () => "blob:foto";
});
afterEach(cleanup);

const groups = sampleKelompok();
const first = groups[0];
const view = (photo: Partial<TeamPhotoView> = {}): TeamPhotoView => ({ url: null, changes: 0, left: 2, ready: true, ...photo });
const draw = (photos: TeamPhotos | null) => {
  render(<KelompokAdmin initial={{ groups, people: sampleKelompokPeople, migrated: true, photos }} crumbs={[]} api={localApi(groups, { photos: photos ?? {} })} />);
  fireEvent.click(screen.getAllByRole("button", { name: /^Lihat anggota Kelompok 1/ })[0]);
  return screen.getByRole("region", { name: "Foto kelompok" });
};

describe("Foto kelompok in Admin", () => {
  it("shows the photo and the members' used count, and resets it to 0", async () => {
    const section = draw({ [first.id]: view({ url: "/api/admin/wam2026/kelompok/x/foto?v=1", changes: 2, left: 0 }) });
    expect(within(section).getByRole("img").getAttribute("src")).toBe("/api/admin/wam2026/kelompok/x/foto?v=1");
    expect(section.textContent).toContain("2 dari 2");
    expect(section.textContent).toContain("tidak bisa mengganti lagi");
    fireEvent.click(within(section).getByRole("button", { name: "Kembalikan jatah ganti" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Foto kelompok" }).textContent).toContain("0 dari 2"));
    expect((within(screen.getByRole("region", { name: "Foto kelompok" })).getByRole("button", { name: "Kembalikan jatah ganti" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("sets a photo picked by the admin, and removes it", async () => {
    const section = draw({ [first.id]: view() });
    // The team's own picture, without a line that explains it (owner, 26 Dec 2026).
    expect(within(section).getByRole("img").getAttribute("src")).toMatch(/^\/wam\/tim\/\w+-lebar\.webp$/);
    expect(section.textContent).not.toMatch(/standar|belum ada foto/i);
    const input = section.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "tim.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Foto kelompok" })).getByRole("img").getAttribute("src")).toBe("blob:foto"));
    fireEvent.click(within(screen.getByRole("region", { name: "Foto kelompok" })).getByRole("button", { name: "Hapus foto" }));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Foto kelompok" })).getByRole("img").getAttribute("src")).toMatch(/^\/wam\/tim\//));
  });

  it("says it waits before the migration, with nothing to press", () => {
    const section = draw(null);
    expect(section.textContent).toContain("menunggu pembaruan sistem");
    expect(within(section).queryByRole("button")).toBeNull();
  });
});
