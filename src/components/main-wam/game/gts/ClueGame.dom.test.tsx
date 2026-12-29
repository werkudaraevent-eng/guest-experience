// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GtsLevelView, GtsSessionView } from "@/lib/main-wam/gts";
import { ClueGame } from "./ClueGame";

/* Guess the Person without faces: the name and the initials stand where the photo would. Made-up names only. */

vi.mock("@/components/main-wam/ui", async original => ({ ...(await original<object>()), useToast: () => ({ show: () => undefined }) }));
afterEach(cleanup);

const level = (n: number, answer: string, done: boolean, imageUrl: string | null = null): GtsLevelView => ({
  level: n, label: `Tingkat ${n}`, grid: 4, targetSec: 60, pointsFast: 0, pointsSlow: 0, guessBonus: 0, question: `q${n}`, imageUrl, ready: true, person: true, options: [],
  clues: [{ text: "Datang paling pagi", imageUrl: null }],
  attempt: { started: true, done, guessed: done ? answer : null, correct: done, points: done ? 100 : 0, answer: done ? answer : null, clue: 1, score: done ? 100 : undefined },
});
const session = (levels: GtsLevelView[]) => ({ id: "s", title: "Guess the Person", status: "dibuka", open: true, person: true, note: "", untilArrival: false, levels }) as GtsSessionView;

describe("ClueGame without faces", () => {
  it("shows the initials of who was guessed, and the photo of who has one", () => {
    render(<ClueGame session={session([level(1, "Raka Contoh", true), level(2, "Rina Contoh", true, "/rina.jpg"), level(3, "", false)])} sample={false} onStep={() => undefined} onExit={() => undefined} />);
    const people = within(screen.getByRole("list", { name: /^Orang 3 dari 3/ }));
    expect(people.getByRole("img", { name: "Raka Contoh" }).textContent).toBe("RC");
    expect(people.getByRole("img", { name: "Rina Contoh" }).getAttribute("src")).toBe("/rina.jpg");
  });

  it("lists the result with initials beside the names", () => {
    const { container } = render(<ClueGame session={session([level(1, "Raka Contoh", true)])} sample={false} onStep={() => undefined} onExit={() => undefined} />);
    expect(screen.getByText("Raka Contoh")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("RC")).toBeTruthy();
  });
});
