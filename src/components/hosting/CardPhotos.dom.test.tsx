import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PraWamApiError } from "@/components/pra-wam/api";
import { CardPhotos } from "./CardPhotos";

// jsdom cannot decode pictures: the fitting is replaced by a fixed result.
const fit = vi.hoisted(() => ({ soft: false }));
vi.mock("@/lib/hosting/photo-fit", () => ({
  fitPhoto: async () => ({ src: "data:image/jpeg;base64,AAAA", blob: new Blob(["fitted"], { type: "image/jpeg" }), x: 40, y: 25, width: 1800, height: 1200, soft: fit.soft }),
}));
beforeEach(() => { fit.soft = false; });
afterEach(cleanup);

const choose = (name = "foto.jpg") => fireEvent.change(screen.getByLabelText("Pilih foto kartu"), { target: { files: [new File(["x"], name, { type: "image/jpeg" })] } });

it("keeps the picture in memory without a server (the prototype)", async () => {
  const onChange = vi.fn();
  render(<CardPhotos theme="casual" layout="tunggal" photos={[]} onChange={onChange} />);
  choose();
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ src: "data:image/jpeg;base64,AAAA", x: 40, y: 25 }]));
});

it("sends the fitted picture to the server and keeps the address it answers, with the point found", async () => {
  const onChange = vi.fn();
  const upload = vi.fn(async () => ({ src: "/api/tv/foto-tamu/v/a.webp", soft: false }));
  render(<CardPhotos theme="corporate" layout="kolase2" photos={[]} upload={upload} onChange={onChange} />);
  choose();
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([{ src: "/api/tv/foto-tamu/v/a.webp", x: 40, y: 25 }]));
  const [sent] = upload.mock.calls[0] as unknown as [Blob];
  expect(sent).toBeInstanceOf(Blob);
  expect(sent.type).toBe("image/jpeg");
  // A data address never reaches the visit: only what the server answered.
  expect(JSON.stringify(onChange.mock.calls)).not.toContain("data:");
});

it("says plainly why a photo was not kept, and changes nothing", async () => {
  const onChange = vi.fn();
  const upload = vi.fn(async () => { throw new PraWamApiError("Penyimpanan foto belum disiapkan. Isi R2_ACCOUNT_ID.", 503); });
  render(<CardPhotos theme="casual" layout="tunggal" photos={[]} upload={upload} onChange={onChange} />);
  choose();
  expect(await screen.findByText(/Penyimpanan foto belum disiapkan/)).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
});

it("tells when the server found the photo small for a TV, and still keeps it", async () => {
  const onChange = vi.fn();
  render(<CardPhotos theme="casual" layout="tunggal" photos={[]} upload={async () => ({ src: "/api/tv/foto-tamu/v/a.webp", soft: true })} onChange={onChange} />);
  choose();
  expect(await screen.findByText(/agak kecil/)).toBeTruthy();
  expect(onChange).toHaveBeenCalled();
});
