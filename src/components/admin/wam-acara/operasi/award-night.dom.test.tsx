import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAwardAdmin } from "@/lib/main-wam/award-night-sample";
import { AwardNight } from "./AwardNight";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const locked = () => ({ ...sampleAwardAdmin(), lockedAt: "2027-01-07T11:00:00Z", lockedBy: "Admin Contoh" });
const answer = (data: unknown, ok = true) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify(ok ? { ok, data, message: "Skor dikunci." } : { ok, message: data }), { status: ok ? 200 : 409 }));
const sent = (fetch: { mock: { calls: unknown[][] } }) => fetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));

describe("Skor dan layar Awarding Night", () => {
  it("warns about photos nobody decided on, asks first, then locks", async () => {
    const fetch = answer(locked());
    render(<AwardNight initial={sampleAwardAdmin()} />);
    expect(screen.getByText("4 foto misi menunggu keputusan.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Buka Peringkat/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Kunci skor" }));
    const dialog = await screen.findByRole("dialog");
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Kunci skor" }));
    await waitFor(() => expect(screen.getByText("Terkunci")).toBeTruthy());
    expect(sent(fetch)).toEqual([{ action: "kunci" }]);
  });

  it("reveals the last place first once locked", async () => {
    const fetch = answer({ ...locked(), scene: "peringkat:6" });
    render(<AwardNight initial={locked()} />);
    fireEvent.click(screen.getByRole("button", { name: "Buka Peringkat 6" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Buka Peringkat 5" })).toBeTruthy());
    expect(sent(fetch)).toEqual([{ action: "layar", scene: "peringkat:6" }]);
  });

  it("says why a press was refused and keeps what it shows", async () => {
    answer("Skor sudah dikunci admin lain. Muat ulang halaman.", false);
    render(<AwardNight initial={sampleAwardAdmin()} />);
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan Top 3" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Skor sudah dikunci admin lain");
    expect(screen.getByText("judul Awarding Night saja")).toBeTruthy();
  });

  it("is closed before the migration, and offers another try when it could not be read", () => {
    const { unmount } = render(<AwardNight initial={{ ...sampleAwardAdmin(), migrated: false }} />);
    expect(screen.getByRole("button", { name: "Kunci skor" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Tampilkan Top 3" }).hasAttribute("disabled")).toBe(true);
    unmount();
    render(<AwardNight initial={null} />);
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });
});
