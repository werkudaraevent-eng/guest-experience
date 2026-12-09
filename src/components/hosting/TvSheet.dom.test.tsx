import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { sampleVisits } from "@/lib/hosting/visit";
import { TvSheet } from "./VisitSheets";

vi.mock("@/lib/hosting/photo-fit", () => ({
  fitPhoto: async () => ({ src: "data:image/jpeg;base64,AAAA", blob: new Blob(["fitted"], { type: "image/jpeg" }), x: 50, y: 30, width: 1800, height: 1200, soft: false }),
}));
afterEach(cleanup);

/** A server that answers each photo with an address of its own. */
const sheet = () => {
  let count = 0;
  const upload = vi.fn(async () => ({ src: `/api/tv/foto-tamu/v/${++count}.webp`, soft: false }));
  const onDiscard = vi.fn(), onSave = vi.fn(), onClose = vi.fn();
  renderIn("id", <TvSheet visit={sampleVisits()[0]} upload={upload} onDiscard={onDiscard} onSave={onSave} onClose={onClose} />);
  const dialog = within(screen.getByRole("dialog", { name: "Layar TV" }));
  fireEvent.click(dialog.getByRole("button", { name: "Casual" }));
  const add = async () => {
    const before = upload.mock.calls.length;
    fireEvent.change(dialog.getByLabelText("Pilih foto kartu"), { target: { files: [new File(["x"], "foto.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(upload.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect((dialog.getByLabelText("Pilih foto kartu") as HTMLInputElement).disabled).toBe(false));
  };
  return { dialog, add, upload, onDiscard, onSave, onClose };
};

it("gives back the photos it kept on the server when the sheet is closed without saving", async () => {
  const { dialog, add, onDiscard, onSave, onClose } = sheet();
  await add();
  fireEvent.click(dialog.getByRole("button", { name: "Batal" }));
  expect(onDiscard).toHaveBeenCalledWith(["/api/tv/foto-tamu/v/1.webp"]);
  expect(onClose).toHaveBeenCalled();
  expect(onSave).not.toHaveBeenCalled();
});

it("keeps the photo the screen is saved with, and gives back one that was replaced along the way", async () => {
  const { dialog, add, upload, onDiscard, onSave } = sheet();
  await add();
  // Ganti: a second photo takes the first one's place.
  fireEvent.click(dialog.getByRole("button", { name: "Ganti" }));
  await add();
  expect(upload).toHaveBeenCalledTimes(2);
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ photos: [expect.objectContaining({ src: "/api/tv/foto-tamu/v/2.webp" })] }));
  expect(onDiscard).toHaveBeenCalledWith(["/api/tv/foto-tamu/v/1.webp"]);
});

it("asks for nothing to be removed when every photo is kept", async () => {
  const { dialog, add, onDiscard, onSave } = sheet();
  await add();
  fireEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(onSave).toHaveBeenCalled();
  expect(onDiscard).not.toHaveBeenCalled();
});
