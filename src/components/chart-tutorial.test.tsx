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

afterEach(() => vi.unstubAllGlobals());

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
  });

  test("displays the entered range values and range factor", () => {
    const { container, getByText } = render(
      <ChartTutorial
        curveHigh="338.19"
        curveLow="286.73"
      />,
    );

    expect(getByText("$338.19")).toBeInTheDocument();
    expect(getByText("$286.73")).toBeInTheDocument();
    expect(getByText("$12.87")).toBeInTheDocument();
    expect(container.querySelector('text')?.textContent).toBe("338.19");
  });

  test("displays the quarter-range factor without using its rounded value for boundaries", () => {
    const { getByText } = render(
      <ChartTutorial curveHigh="300" curveLow="198.852" />,
    );

    expect(getByText("$25.29")).toBeInTheDocument();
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
    expect(lines.map((line) => line.getAttribute("y1"))).toEqual(["80", "192"]);
  });

  test("shows the same quarter boundaries for the example and explains inclusivity", () => {
    const { getByRole, container } = render(<ChartTutorial />);
    const label = getByRole("img").getAttribute("aria-label") ?? "";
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
