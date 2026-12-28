// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScoreSlider } from "./ScoreSlider";

afterEach(cleanup);
function Host({ start }: { start?: number }) {
  const [value, setValue] = useState(start);
  return <><ScoreSlider label="Teknik Vokal" value={value} onChange={setValue} /><p data-testid="given">{value ?? "belum"}</p></>;
}
const given = () => screen.getByTestId("given").textContent;
const slider = () => screen.getByRole("slider", { name: "Teknik Vokal" }) as HTMLInputElement;

describe("ScoreSlider", () => {
  it("is not a score until it is touched, and a tap on the waiting thumb counts", () => {
    render(<Host />);
    expect(slider().getAttribute("aria-valuetext")).toBe("Belum dinilai");
    expect(given()).toBe("belum");
    fireEvent.click(slider());
    expect(given()).toBe("50");
  });

  it("slides, and steps by one within 1 to 100", () => {
    render(<Host />);
    fireEvent.change(slider(), { target: { value: "99" } });
    expect(slider().getAttribute("aria-valuetext")).toBe("99 dari 100");
    fireEvent.click(screen.getByRole("button", { name: "Tambah Teknik Vokal" }));
    expect(given()).toBe("100");
    expect((screen.getByRole("button", { name: "Tambah Teknik Vokal" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kurangi Teknik Vokal" }));
    expect(given()).toBe("99");
  });

  it("keeps the score when the finger was only scrolling the page", () => {
    render(<Host start={70} />);
    fireEvent.pointerDown(slider());
    fireEvent.change(slider(), { target: { value: "20" } });
    fireEvent.pointerCancel(slider());
    expect(given()).toBe("70");
  });
});
