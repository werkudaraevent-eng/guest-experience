import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AiPromptAdmin } from "./AiPromptAdmin";

/* Admin WAM 2026, Verifikasi AI: the task that judges a Timeline post reads its two thresholds the other way round. */

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const status = { ready: true, activeProvider: "Contoh", activeModel: "contoh", fallbacks: [] };

describe("Kualitas posting Momen", () => {
  it("names its thresholds for what they do", () => {
    render(<AiPromptAdmin status={status} />);
    const card = within(screen.getByRole("heading", { name: "Kualitas posting Momen" }).closest("section")!);
    expect((card.getByLabelText("Tahan poin mulai dari skor") as HTMLInputElement).value).toBe("85");
    expect((card.getByLabelText("Tandai ragu mulai dari skor") as HTMLInputElement).value).toBe("50");
    expect(card.queryByLabelText(/lolos otomatis/)).toBeNull();
  });

  it("tries a photo with a caption and shows the verdict", async () => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:contoh" }));
    const sent: FormData[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => { sent.push(init.body as FormData); return Response.json({ ok: true, data: { putusan: "Buatan AI", skor: 92, alasan: ["Ada tanda air.", "Skor spam 1, skor buatan AI 92."] } }); }));
    const { container } = render(<AiPromptAdmin status={status} />);
    fireEvent.change(screen.getByLabelText("Jenis verifikasi"), { target: { value: "momen_kualitas" } });
    fireEvent.change(screen.getByLabelText("Caption posting (boleh kosong)"), { target: { value: "Seru" } });
    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Jalankan uji" }));
    await waitFor(() => expect(screen.getByText("Putusan: Buatan AI")).toBeTruthy());
    expect([sent[0].get("taskKey"), sent[0].get("title")]).toEqual(["momen_kualitas", "Seru"]);
  });
});
