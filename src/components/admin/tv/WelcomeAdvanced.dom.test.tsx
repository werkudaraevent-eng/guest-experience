import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { WelcomeAdvanced, WelcomePreview, type WelcomeSetting } from "./WelcomeAdvanced";

afterEach(cleanup);

/** One line and no company: the middle of the sign has room to spare, so the words can be moved. */
const sample = { name: "Bu Elita Dwi W", note: "" };
/** Two lines and the company: the middle is full. */
const full = { name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance" };
/** The panel with the state its parent keeps: what the sliders change is what the previews draw. */
function Host({ start = { shift: 0, scale: 100 }, seen, words = sample }: { start?: WelcomeSetting; seen?: (setting: WelcomeSetting) => void; words?: typeof sample }) {
  const [setting, setSetting] = useState(start);
  return <WelcomeAdvanced id="uji" sample={words} design="werkudara" setting={setting} onChange={next => { setSetting(next); seen?.(next); }} />;
}
const own = (view: HTMLElement) => view.querySelector("h1")!.parentElement as HTMLElement;

describe("Edit lanjutan of a welcome", () => {
  it("starts closed on the layout's own setting, and says so", () => {
    const { container } = render(<Host />);
    expect(container.querySelector("details")?.hasAttribute("open")).toBe(false);
    expect(screen.getByText("Edit lanjutan: letak dan ukuran tulisan")).toBeTruthy();
    const up = screen.getByLabelText("Naik / turun") as HTMLInputElement;
    const size = screen.getByLabelText("Ukuran tulisan") as HTMLInputElement;
    // It may move as far as the sign leaves room, here 10 each way.
    expect([up.min, up.max, up.step, up.value]).toEqual(["-10", "10", "1", "0"]);
    expect([size.min, size.max, size.step, size.value]).toEqual(["80", "120", "5", "100"]);
    expect(screen.getAllByText("Bawaan")).toHaveLength(2);
    expect((screen.getByRole("button", { name: "Kembalikan ke bawaan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens by itself when something is already set by hand", () => {
    const { container } = render(<Host start={{ shift: -4, scale: 100 }} />);
    expect(container.querySelector("details")?.hasAttribute("open")).toBe(true);
    expect(screen.getByText("Naik 4")).toBeTruthy();
  });

  it("shows the slide on a TV lying down and on one standing up, and both follow the sliders", () => {
    const { container } = render(<Host />);
    const landscape = screen.getByRole("img", { name: "Tampilan Mendatar 16:9" });
    const portrait = screen.getByRole("img", { name: "Tampilan Tegak 9:16" });
    expect(landscape.getAttribute("data-orientation")).toBe("mendatar");
    expect(portrait.getAttribute("data-orientation")).toBe("tegak");
    // Each is the board's own slide, with the guest's words as typed.
    for (const view of [landscape, portrait]) {
      expect(view.querySelector("h1")?.textContent).toBe("Bu Elita Dwi W");
      expect(view.querySelector("section")?.hasAttribute("data-contained")).toBe(true);
      expect(own(view).style.getPropertyValue("--shift")).toBe("0");
    }
    fireEvent.change(screen.getByLabelText("Naik / turun"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Ukuran tulisan"), { target: { value: "110" } });
    for (const view of [landscape, portrait]) {
      expect(own(view).style.getPropertyValue("--shift")).toBe("6");
      expect(own(view).style.getPropertyValue("--scale")).toBe("1.1");
    }
    expect(screen.getByText("Turun 6")).toBeTruthy();
    expect(screen.getByText("110%")).toBeTruthy();
    expect(container.querySelectorAll("figcaption")).toHaveLength(2);
  });

  it("hands the parent the new setting at each move, and puts everything back with one button", () => {
    const seen: WelcomeSetting[] = [];
    render(<Host seen={setting => seen.push(setting)} />);
    fireEvent.change(screen.getByLabelText("Naik / turun"), { target: { value: "-6" } });
    fireEvent.change(screen.getByLabelText("Ukuran tulisan"), { target: { value: "90" } });
    expect(seen).toEqual([{ shift: -6, scale: 100 }, { shift: -6, scale: 90 }]);
    expect(screen.getByText("Naik 6")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kembalikan ke bawaan" }));
    expect(seen.at(-1)).toEqual({ shift: 0, scale: 100 });
    expect((screen.getByLabelText("Naik / turun") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Ukuran tulisan") as HTMLInputElement).value).toBe("100");
  });

  it("cannot move words that already fill the middle of the sign, and says why", () => {
    render(<Host words={full} start={{ shift: -8, scale: 100 }} />);
    const up = screen.getByLabelText("Naik / turun") as HTMLInputElement;
    expect([up.min, up.max, up.value, up.disabled]).toEqual(["0", "0", "0", true]);
    expect(screen.getByText(/Tulisan sudah memenuhi ruang di tengah tanda/)).toBeTruthy();
    // What was set is kept, and can still be put back.
    expect((screen.getByRole("button", { name: "Kembalikan ke bawaan" }) as HTMLButtonElement).disabled).toBe(false);
    // The previews do not move the words over the picture either.
    expect(own(screen.getByRole("img", { name: "Tampilan Tegak 9:16" })).style.getPropertyValue("--shift")).toBe("0");
    // A smaller size makes room again.
    fireEvent.change(screen.getByLabelText("Ukuran tulisan"), { target: { value: "80" } });
    expect((screen.getByLabelText("Naik / turun") as HTMLInputElement).disabled).toBe(false);
  });

  it("holds a stored setting within the room: the slider shows where the words really stand", () => {
    render(<Host start={{ shift: -15, scale: 100 }} />);
    expect((screen.getByLabelText("Naik / turun") as HTMLInputElement).value).toBe("-10");
    expect(screen.getByText("Naik 10")).toBeTruthy();
  });

  it("writes a name when none is typed yet, so the preview is never empty", () => {
    render(<WelcomePreview sample={{ name: "", note: "" }} design="werkudara" setting={{ shift: 0, scale: 100 }} />);
    expect(within(screen.getByRole("img", { name: "Tampilan Mendatar 16:9" })).getByRole("heading", { name: "Nama tamu" })).toBeTruthy();
  });

  it("cannot be moved while a save is under way", () => {
    render(<WelcomeAdvanced id="uji" sample={sample} design="werkudara" setting={{ shift: 3, scale: 100 }} onChange={() => {}} disabled />);
    expect((screen.getByLabelText("Naik / turun") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Kembalikan ke bawaan" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
