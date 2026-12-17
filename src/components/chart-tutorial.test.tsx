/*
 * Copyright (C) 2026 [e.t.ii aka genoTrades]
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://gnu.org>.
 */

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ChartTutorial } from "@/components/chart-tutorial";
import { DecisionMatrixDialog } from "@/components/decision-matrix-dialog";
import { LanguageProvider } from "@/components/language-provider";
import { LANGUAGE_STORAGE_KEY } from "@/lib/languages";
import { translateText } from "@/lib/translations";

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => { },
    removeEventListener: () => { },
    addListener: () => { },
    removeListener: () => { },
    dispatchEvent: () => false,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
});

describe("given ChartTutorial", () => {
  beforeEach(() => stubMatchMedia(false));

  test("shows the supply and demand zones without entry or target labels", () => {
    const { container } = render(<ChartTutorial />);

    expect(container.textContent).toContain("Supply zone");
    expect(container.textContent).toContain("Demand zone");
    expect(container.textContent).not.toContain("your entry");
    expect(container.textContent).not.toContain("your target");
  });

  test.each([
    ["108", "122", [0, 2, 0]],
    ["107.5", "122.5", [1, 0, 1]],
  ] as const)("quarter-range matrix highlights demand %s and supply %s in the correct bands", async (demand, supply, expected) => {
    const user = userEvent.setup();
    render(<DecisionMatrixDialog curveLow="100" curveHigh="130"
      demandProximal={demand} supplyProximal={supply} trend="uptrend" />);
    await user.click(screen.getByRole("button", { name: "See the Decision Matrix" }));
    const dialog = screen.getByRole("dialog");
    expect([...dialog.querySelectorAll("tbody tr")].map((row) =>
      row.querySelectorAll("td.animate-pulse-ring").length)).toEqual([...expected]);
  });

  test("exposes the four edge fields in the SVG's accessible name", () => {
    // role="img" means assistive tech reads only the label, not the inner text,
    // so the distal/proximal edge mapping has to live in the aria-label.
    const { getByRole } = render(<ChartTutorial />);
    const label = getByRole("img").getAttribute("aria-label") ?? "";
    for (const field of [
      "Demand proximal",
      "Demand distal",
      "Supply distal",
      "Supply proximal",
    ]) {
      expect(label).toContain(field);
    }
    expect(label).toContain("Range high: HTF supply zone proximal line.");
    expect(label).toContain("Range low: HTF demand zone proximal line.");
  });

  test("places the range between the proximal edges of the HTF zones", () => {
    const { container } = render(<ChartTutorial />);
    const range = container.querySelector('rect[fill="none"]')!;
    const supply = container.querySelector('rect[class*="fill-red-500/15"]')!;
    const demand = container.querySelector('rect[class*="fill-emerald-500/18"]')!;
    const rangeHigh = Number(range.getAttribute("y"));
    const rangeLow = rangeHigh + Number(range.getAttribute("height"));
    expect(Number(supply.getAttribute("y")) + Number(supply.getAttribute("height"))).toBe(rangeHigh);
    expect(Number(demand.getAttribute("y"))).toBe(rangeLow);
  });

  test.each(["ar", "he"] as const)("localizes proximal range guidance in %s without mirroring the diagram", (language) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    render(<LanguageProvider><ChartTutorial /></LanguageProvider>);
    const diagram = screen.getByRole("img");
    expect(document.documentElement.dir).toBe("rtl");
    expect(diagram).toHaveAttribute("direction", "ltr");
    expect(diagram).toHaveAccessibleName(new RegExp(translateText(language, "HTF supply zone proximal line")));
    expect(diagram).toHaveAccessibleName(new RegExp(translateText(language, "HTF demand zone proximal line")));
  });

  test.each(["en", "es", "ar", "he"] as const)("shows entered range values only in the %s illustration and its accessible name", (language) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    const { container } = render(
      <LanguageProvider><ChartTutorial curveHigh="338.19" curveLow="286.73" /></LanguageProvider>,
    );
    const diagram = screen.getByRole("img");
    expect(diagram).toHaveTextContent("338.19");
    expect(diagram).toHaveTextContent("286.73");
    expect(diagram).toHaveAccessibleName(new RegExp(`${translateText(language, "Range high")}: 338\\.19`));
    expect(diagram).toHaveAccessibleName(new RegExp(`${translateText(language, "Range low")}: 286\\.73`));
    expect(screen.getAllByText(translateText(language, "Range high"))).toHaveLength(1);
    expect(screen.getAllByText(translateText(language, "Range low"))).toHaveLength(1);
    expect(container).not.toHaveTextContent("Range factor");
    expect(container).not.toHaveTextContent("$12.87");
    expect(container.querySelector('text')?.textContent).toBe("338.19");
  });

  test("positions the range boundaries at 25% and 75% without rounding prices", () => {
    const { container } = render(
      <ChartTutorial curveHigh="338.19" curveLow="286.73" />,
    );
    const boundaryLabels = [...container.querySelectorAll("text")]
      .map((text) => text.textContent)
      .filter((text) => text === "325.325" || text === "299.595");

    expect(boundaryLabels).toEqual(["325.325", "299.595"]);
    const lines = [...container.querySelectorAll('line[stroke-dasharray="3 3"]')];
    expect(lines.map((line) => line.getAttribute("y1"))).toEqual(["104", "216"]);
  });

  test("shows the same quarter boundaries for the example and explains inclusivity", () => {
    const { getByRole, container } = render(<ChartTutorial />);
    const label = getByRole("img").getAttribute("aria-label") ?? "";
    expect(label).toContain("Range high: 130.00.");
    expect(label).toContain("Range low: 100.00.");
    expect(label).toContain("Wholesale: 25% or below");
    expect(label).toContain("above 25% and below 75%");
    expect(label).toContain("Retail: 75% or above");
    const labels = [...container.querySelectorAll("text")].map((node) => node.textContent);
    expect(labels).toContain("107.5");
    expect(labels).toContain("122.5");
    expect(getByRole("img")).toHaveAttribute("direction", "ltr");
  });

  test("under reduced motion: shows no animated cues and hides Replay", () => {
    stubMatchMedia(true);
    const { container, queryByRole } = render(
      <ChartTutorial />,
    );

    expect(queryByRole("button", { name: /replay/i })).toBeNull();
    const animated = [...container.querySelectorAll("g")].some((g) =>
      g.getAttribute("style")?.includes("animation"),
    );
    expect(animated).toBe(false);
  });
});
