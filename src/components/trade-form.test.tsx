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
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import type { FormState } from "@/components/trade-builder-app";
import { STEPS, TopStepper, TradeForm } from "@/components/trade-form";

const baseForm = (overrides: Partial<FormState> = {}): FormState => ({
  ticker: "NVDA",
  accountBalance: "600",
  riskTolerance: "2",
  targetBuffer: "75",
  targetMode: "percent",
  direction: "long",
  trend: "uptrend",
  timeframe: "daily",
  atr: "4",
  curveLow: "100",
  curveHigh: "130",
  demandHigh: "108",
  demandLow: "106",
  supplyHigh: "126",
  supplyLow: "124",
  strength: "1",
  time: "0.5",
  freshness: "2",
  opposingStrength: "",
  opposingTime: "",
  opposingFreshness: "",
  openTradeRisk: "0",
  ...overrides,
  xltAcknowledgement: overrides.xltAcknowledgement ?? "",
});

// Every checkbox in the per-scenario XLT dialog.
function xltChecklist() {
  if (!screen.queryByRole("dialog")) {
    fireEvent.click(
      screen.getByRole("button", {
        name: /review xlt checklist|xlt checklist complete/i,
      }),
    );
  }
  return within(screen.getByRole("dialog")).getAllByRole("checkbox");
}

// Renders the wizard parked on the Zones step, holding real form state so
// edits flow through onChange the way they do in the app.
function ZonesStep({ initial }: { initial: FormState }) {
  const [form, setForm] = useState<FormState>(initial);
  const [step, setStep] = useState(3);
  return (
    <TradeForm
      form={form}
      onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
      step={step}
      onBack={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => setStep((s) => s + 1)}
      showAdvanced={false}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />
  );
}

// Renders the wizard parked on the pre-steps screen (balance + ATR), holding
// real form state so edits flow through onChange the way they do in the app.
function AccountStep({ initial }: { initial: FormState }) {
  const [form, setForm] = useState<FormState>(initial);
  return (
    <TradeForm
      form={form}
      onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
      step={0}
      onBack={() => { }}
      onNext={() => { }}
      showAdvanced={false}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />
  );
}

// Renders the pre-steps screen with advanced settings open, holding real form
// state so the blur clamp flows through onChange the way it does in the app.
function AdvancedSettings({ initial }: { initial: FormState }) {
  const [form, setForm] = useState<FormState>(initial);
  return (
    <TradeForm
      form={form}
      onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
      step={0}
      onBack={() => { }}
      onNext={() => { }}
      showAdvanced={true}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />
  );
}

test("Pre-steps stays outside the numbered step count", () => {
  const { container, unmount } = render(
    <TradeForm
      form={baseForm()}
      onChange={() => { }}
      step={0}
      onBack={() => { }}
      onNext={() => { }}
      showAdvanced={false}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />,
  );
  expect(screen.queryByText("Step 1 of 4")).not.toBeInTheDocument();
  expect(container.querySelectorAll(".h-1.flex-1")).toHaveLength(5);
  unmount();

  render(
    <TradeForm
      form={baseForm()}
      onChange={() => { }}
      step={1}
      onBack={() => { }}
      onNext={() => { }}
      showAdvanced={false}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />,
  );
  expect(screen.getByText("Step 1 of 5")).toBeInTheDocument();
});

test("desktop stepper leaves Pre-steps unnumbered and labels the final screen S.E.T.S. as Step 5", () => {
  const { rerender } = render(<TopStepper step={1} reachable={STEPS.length} onJump={() => { }} />);
  const stepper = screen.getByRole("navigation", { name: "Steps" });
  const preSteps = within(stepper).getByRole("button", { name: "Pre-steps" });
  const curve = within(stepper).getByRole("button", { name: /1\s*Curve/ });
  expect(preSteps.firstElementChild).toHaveTextContent("Pre-steps");
  expect(curve.firstElementChild).toHaveTextContent("1");

  rerender(<TopStepper step={4} reachable={STEPS.length} onJump={() => { }} />);
  const setsStep = within(stepper).getByRole("button", { name: /5\s*S\.E\.T\.S\./ });
  expect(setsStep).toBeDisabled();

  rerender(<TopStepper step={5} reachable={STEPS.length} onJump={() => { }} />);
  expect(within(stepper).getByRole("button", { name: /5\s*S\.E\.T\.S\./ })).toBeDisabled();
});

describe("given the advanced settings caps", () => {
  test("given a risk above 2%: should snap the field down to 2 on blur", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm({ riskTolerance: "2" })} />);
    const risk = screen.getByLabelText("Risk per trade (%)");

    await user.clear(risk);
    await user.type(risk, "5");
    expect(risk).toHaveValue(5); // shown as typed until it loses focus
    await user.tab();

    expect(risk).toHaveValue(2);
  });

  test("given a buffer above 80%: should snap the field down to 80 on blur", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm()} />);
    const buffer = screen.getByLabelText("Target buffer (%)");

    await user.clear(buffer);
    await user.type(buffer, "90");
    await user.tab();

    expect(buffer).toHaveValue(80);
  });

  test("given a buffer below 75%: should snap the field up to 75 on blur", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm()} />);
    const buffer = screen.getByLabelText("Target buffer (%)");

    await user.clear(buffer);
    await user.type(buffer, "50");
    await user.tab();

    expect(buffer).toHaveValue(75);
  });

  test("given a value already in range: should leave it untouched on blur", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm()} />);
    const risk = screen.getByLabelText("Risk per trade (%)");

    await user.clear(risk);
    await user.type(risk, "1.5");
    await user.tab();

    expect(risk).toHaveValue(1.5);
  });

  test("given the target mode control: should offer percentage / 3:1 / auto and switch", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm()} />);
    const group = screen.getByRole("radiogroup", { name: "Target mode" });
    const options = within(group)
      .getAllByRole("radio")
      .map((r) => r.textContent);
    expect(options).toEqual(["Percentage", "3:1 R:R", "Auto"]);

    // The visible label reads "3:1 R:R"; the accessible name keeps that and
    // spells it out (WCAG 2.5.3), so it reads "3:1 R:R, 3 to 1 reward to risk".
    const ratio = { name: "3:1 R:R, 3 to 1 reward to risk" };
    // Percentage is selected by default; switching to 3:1 checks it.
    expect(within(group).getByRole("radio", { name: "Percentage" })).toBeChecked();
    await user.click(within(group).getByRole("radio", ratio));
    expect(within(group).getByRole("radio", ratio)).toBeChecked();
  });

  test("given a mechanical target mode: should collapse the target buffer field", async () => {
    // Per Eugene: the buffer % only means something in Percentage mode, so
    // 3:1 and Auto hide the control rather than leave it inert on screen.
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm()} />);
    expect(screen.getByLabelText("Target buffer (%)")).toBeInTheDocument();

    const group = screen.getByRole("radiogroup", { name: "Target mode" });
    await user.click(within(group).getByRole("radio", { name: "Auto" }));
    expect(screen.queryByLabelText("Target buffer (%)")).not.toBeInTheDocument();

    await user.click(
      within(group).getByRole("radio", { name: "3:1 R:R, 3 to 1 reward to risk" }),
    );
    expect(screen.queryByLabelText("Target buffer (%)")).not.toBeInTheDocument();

    await user.click(within(group).getByRole("radio", { name: "Percentage" }));
    expect(screen.getByLabelText("Target buffer (%)")).toBeInTheDocument();
  });

  test("given an open-trade risk without cents: should pad to two decimals on blur", async () => {
    const user = userEvent.setup();
    render(<AdvancedSettings initial={baseForm({ openTradeRisk: "0" })} />);
    const openRisk = screen.getByLabelText("Risk in open trades ($)");

    await user.clear(openRisk);
    await user.type(openRisk, "22");
    await user.tab();

    expect(openRisk).toHaveValue("22.00");
  });
});

test("the pre-steps ATR hint links to Finviz", () => {
  render(<AccountStep initial={baseForm()} />);

  const finvizLink = screen.getByRole("link", { name: "finviz.com" });
  expect(finvizLink).toHaveAttribute("href", "https://finviz.com/");
  expect(finvizLink).toHaveAttribute("target", "_blank");
  expect(finvizLink.parentElement).toHaveTextContent(
    "From finviz.com (14-day Average True Range)",
  );
});

describe("given the comma-formatted account balance field", () => {
  test("given a ticker: should normalize it to uppercase log-safe characters", async () => {
    const user = userEvent.setup();
    render(<AccountStep initial={baseForm({ ticker: "" })} />);
    const ticker = screen.getByLabelText("Ticker symbol");

    await user.type(ticker, "xau/usd");

    expect(ticker).toHaveValue("XAUUSD");
  });

  test("given deleting the comma directly: should keep the caret in place, not jump to the end", () => {
    render(<AccountStep initial={baseForm({ accountBalance: "1234" })} />);
    const input = screen.getByLabelText(
      "Account balance ($)",
    ) as HTMLInputElement;
    expect(input.value).toBe("1,234");

    // Backspace over the comma at index 1: browser deletes it and leaves the
    // caret where the comma was, right after "1".
    fireEvent.change(input, {
      target: { value: "1234", selectionStart: 1, selectionEnd: 1 },
    });

    expect(input.value).toBe("1,234");
    expect(input.selectionStart).toBe(1);
  });

  test("given a leading minus: should keep it instead of silently stripping it", async () => {
    const user = userEvent.setup();
    render(<AccountStep initial={baseForm({ accountBalance: "" })} />);
    const input = screen.getByLabelText("Account balance ($)");

    await user.type(input, "-5");

    expect(input).toHaveValue("-5");
  });
});

// Renders the wizard parked on the Curve step.
function CurveStep({ initial }: { initial: FormState }) {
  const [form, setForm] = useState<FormState>(initial);
  return (
    <TradeForm
      form={form}
      onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
      step={1}
      onBack={() => { }}
      onNext={() => { }}
      showAdvanced={false}
      onToggleAdvanced={() => { }}
      autoOpenTradeRisk={false}
      onToggleAutoOpenTradeRisk={() => { }}
    />
  );
}

// The input order is the point of the top-down flow, and it's exactly the kind
// of thing a later layout refactor undoes without anyone noticing.
describe("given the top-down input order", () => {
  test("given the Curve step: should ask for the high before the low", () => {
    render(<CurveStep initial={baseForm()} />);
    const labels = screen
      .getAllByRole("textbox")
      .map((i) => i.getAttribute("id"));
    expect(labels).toEqual(["curveHigh", "curveLow"]);
    expect(screen.getByText("HTF supply zone proximal line")).toBeInTheDocument();
    expect(screen.getByText("HTF demand zone proximal line")).toBeInTheDocument();
  });

  test("accepts trade zones whose proximal edges are at the HTF range boundaries", () => {
    render(<ZonesStep initial={baseForm({
      curveLow: "100", curveHigh: "130",
      demandLow: "98", demandHigh: "100", supplyLow: "130", supplyHigh: "132",
    })} />);
    expect(screen.getByRole("button", { name: /^next$/i })).toBeEnabled();
  });

  test("given the Zones step: should run supply distal down to demand distal, then direction", () => {
    render(<ZonesStep initial={baseForm()} />);
    const ids = screen.getAllByRole("textbox").map((i) => i.getAttribute("id"));
    // Top-down as the chart reads: supply above (distal over proximal), then
    // demand below (proximal over distal).
    expect(ids).toEqual(["supplyHigh", "supplyLow", "demandHigh", "demandLow"]);

    // Direction is deliberately last: mark the zones as they appear, then
    // decide which way to trade them.
    const direction = screen.getByRole("radiogroup", { name: "Direction" });
    const lastPrice = screen.getByLabelText("Demand distal ($)");
    expect(
      lastPrice.compareDocumentPosition(direction) &
      Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe("given the Zones step guard", () => {
  test("given a demand zone with the low above the high: should disable Next and show the error, then recover after a fix", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({ demandLow: "110" })} />);

    // The guard is active: the action button is disabled and the field errors.
    const blocked = screen.getByRole("button", {
      name: /check the highlighted values/i,
    });
    expect(blocked).toBeDisabled();

    // The error is wired to the field, not just rendered somewhere: the input
    // is marked invalid and exposes the message as its accessible description.
    const demandDistal = screen.getByLabelText("Demand distal ($)");
    expect(demandDistal).toHaveAttribute("aria-invalid", "true");
    expect(demandDistal).toHaveAccessibleDescription(
      /demand distal must be below demand proximal/i,
    );

    // Correct the demand distal so the zone has real height.
    await user.clear(demandDistal);
    await user.type(demandDistal, "106");

    // The error clears, and with it the invalid state and description.
    expect(
      screen.queryByText(/demand distal must be below demand proximal/i),
    ).not.toBeInTheDocument();
    expect(demandDistal).not.toHaveAttribute("aria-invalid");
    const next = screen.getByRole("button", { name: /^next$/i });
    expect(next).toBeEnabled();

    await user.click(next);
    expect(
      screen.getByRole("heading", { name: "O.E. Scorecard" }),
    ).toBeInTheDocument();
  });
});

describe("given the direction control on the Zones step", () => {
  test("switching direction should flip the entry/target sentence, not the geometry", async () => {
    const user = userEvent.setup();
    // Max judged ratings keep the short XLT entry (trend 0) at 8, above the 7 cutoff.
    render(<ZonesStep initial={baseForm({
      strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />); // long by default

    // Long: enter demand, target supply.
    expect(
      screen.getByText(/you enter at the demand zone/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Sell short" }));

    // Short: the roles swap — enter supply, target demand.
    expect(
      screen.getByText(/you enter at the supply zone/i),
    ).toBeInTheDocument();

    // The XLT checklist belongs to Score, not Zones.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^next$/i })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByRole("button", { name: /review xlt checklist · 0\/5$/i })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();
  });

  test("given an XLT matrix cell: should allow Zones to advance and require acknowledgement on Score", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend", strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByRole("heading", { name: "O.E. Scorecard" })).toBeInTheDocument();
    xltChecklist();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /xlt long scenario 1/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();

    // Checking some, but not all, criteria keeps the trade blocked.
    const reopenedForChecks = xltChecklist();
    for (const criterion of reopenedForChecks.slice(0, -1)) await user.click(criterion);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();
    const reopenedChecklist = xltChecklist();
    await user.click(reopenedChecklist[reopenedChecklist.length - 1]);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
    const checkedChecklist = xltChecklist();
    await user.click(checkedChecklist[0]);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();
  });

  test("should preserve checked items when the XLT checklist dialog closes and reopens", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend", strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    const [firstCheck] = xltChecklist();
    await user.click(firstCheck);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /review xlt checklist · 1\/5$/i })).toBeInTheDocument();

    const [reopenedFirstCheck] = xltChecklist();
    expect(reopenedFirstCheck).toBeChecked();
  });

  test("should keep scorecard requirements out of the manual XLT checklist", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend", strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    const checklist = xltChecklist();
    expect(checklist).toHaveLength(5);
    expect(screen.queryByText(/strength:|freshness:|profit zone:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Strength must score 2\/2/)).not.toBeInTheDocument();
  });

  test("should notify and block when XLT strength or freshness misses its scorecard minimum", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend",
      strength: "1",
      time: "1",
      freshness: "2",
      opposingStrength: "2",
      opposingTime: "1",
      opposingFreshness: "2",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) await user.click(criterion);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));

    expect(screen.getByText("Strength must score 2/2 on the scorecard.")).toBeInTheDocument();
    expect(screen.getByText("Purity must score 4/4 on the scorecard.")).toBeInTheDocument();
    expect(screen.queryByText(/opposing target zone.*at least 7/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /xlt score requirements not met/i })).toBeDisabled();
  });

  test("should leave target-zone quality to the user rather than gating on its score", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend",
      strength: "2",
      time: "1",
      freshness: "2",
      opposingStrength: "0",
      opposingTime: "0",
      opposingFreshness: "0",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) await user.click(criterion);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));

    expect(screen.queryByText(/opposing target zone.*at least 7/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });

  test("should notify and block when Scenario 2 profit zone is below 5:1", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "uptrend",
      curveHigh: "140",
      demandHigh: "134",
      demandLow: "132",
      supplyHigh: "138",
      supplyLow: "136",
      strength: "2",
      time: "1",
      freshness: "2",
      opposingStrength: "2",
      opposingTime: "1",
      opposingFreshness: "2",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) await user.click(criterion);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));

    expect(screen.getByText(/Profit zone is 1\.00:1/)).toBeInTheDocument();
    expect(screen.getByText(/this XLT scenario requires at least 5:1/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /xlt score requirements not met/i })).toBeDisabled();
  });

  test("given a non-XLT matrix cell: should not show an acknowledgement on Zones or Score", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm()} />);

    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: /review xlt checklist/i })).toBeNull();
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });

  test("changing a zone-driving field should clear the XLT acknowledgement", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend", strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />);

    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) {
      await user.click(criterion);
      expect(criterion).toBeChecked();
    }

    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    await user.click(screen.getByRole("button", { name: /^back$/i }));
    const supply = screen.getByLabelText("Supply distal ($)");
    await user.clear(supply);
    await user.type(supply, "128");

    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) expect(criterion).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();
  });
});

describe("given the odds-enhancer controls on the Score step", () => {
  test("an entry zone scoring below 7 blocks continuing until it is re-scored", async () => {
    const user = userEvent.setup();
    // Long sideways in wholesale: trend 1 + curve 1 + profit zone 2 + 1/0.5/1 = 6.5.
    render(<ZonesStep initial={baseForm({ trend: "sideways" })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Unqualified Entry Zone");
    expect(alert).toHaveTextContent(/no action on a score below 7 \(70%\)\. Choose and score a different entry zone to continue\./);
    expect(screen.getByRole("button", { name: "Score below 7" })).toBeDisabled();

    // Raising Strength and Freshness to 2 brings the total above 7.
    const entry = within(screen.getByRole("region", { name: "Entry zone scorecard" }));
    for (const [factor, choice] of [["Strength", "Best strength, 2 points"], ["Purity", "Best purity, 4 points"]]) {
      await user.click(entry.getByRole("button", { name: factor }));
      await user.click(screen.getByRole("button", { name: choice }));
    }
    expect(screen.queryByText(/Unqualified Entry Zone/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });

  test("a low target zone score does not block continuing", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({ opposingStrength: "0", opposingTime: "0", opposingFreshness: "0" })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.queryByText(/Unqualified Entry Zone/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });

  test("switching to an unanswered target keeps its ratings unanswered and blocks submission until switching back", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm()} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(screen.getByRole("button", { name: "Switch to sell short" }));
    const entry = within(screen.getByRole("region", { name: "Entry zone scorecard" }));
    for (const factor of ["Strength", "Time", "Purity"]) {
      expect(entry.getByRole("button", { name: factor }).textContent).toBe("");
    }
    expect(entry.getByLabelText("Total odds-enhancer score")).toHaveTextContent("-");
    expect(screen.getByRole("button", { name: "3 fields left" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Switch to buy long" }));
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
    expect(within(screen.getByRole("region", { name: "Entry zone scorecard" })).getByRole("button", { name: "Time" })).toHaveTextContent("0.5");
  });

  test("switching clears XLT verification, closes rating popups, and requires verification again on returning to XLT", async () => {
    const user = userEvent.setup();
    render(<ZonesStep initial={baseForm({
      trend: "downtrend", strength: "2", time: "1", freshness: "2",
      opposingStrength: "2", opposingTime: "1", opposingFreshness: "2",
    })} />);
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    for (const criterion of xltChecklist()) await user.click(criterion);
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    const entry = within(screen.getByRole("region", { name: "Entry zone scorecard" }));
    await user.click(entry.getByRole("button", { name: "Strength" }));
    expect(screen.getByRole("img", { name: /Strength reference/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Switch to sell short" }));
    expect(screen.queryByRole("img", { name: /Strength reference/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Switch to buy long" }));
    for (const criterion of xltChecklist()) expect(criterion).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Close XLT checklist" }));
    expect(screen.getByRole("button", { name: /confirm xlt criteria/i })).toBeDisabled();
  });

  test("should display the automatically calculated trend, curve, and profit-zone scores", () => {
    render(
      <TradeForm
        form={baseForm()}
        onChange={() => { }}
        step={4}
        onBack={() => { }}
        onNext={() => { }}
        showAdvanced={false}
        onToggleAdvanced={() => { }}
        autoOpenTradeRisk={false}
        onToggleAutoOpenTradeRisk={() => { }}
      />,
    );

    const entry = within(screen.getByRole("region", { name: "Entry zone scorecard" }));
    expect(entry.getByRole("status", { name: "Trend score" })).toHaveTextContent("2");
    expect(entry.getByRole("status", { name: "Curve score" })).toHaveTextContent("1");
    expect(entry.getByRole("status", { name: "Profit zone score" })).toHaveTextContent("2");
    expect(entry.getByText("Auto-scored odds enhancers")).toBeInTheDocument();
    expect(entry.getByRole("status", { name: "Total odds-enhancer score" })).toHaveTextContent("7.5");
    const opposing = within(screen.getByRole("region", { name: "Target zone scorecard" }));
    expect(opposing.getByRole("status", { name: "Trend score" })).toHaveTextContent("0");
    expect(opposing.getByRole("status", { name: "Curve score" })).toHaveTextContent("1");
    expect(opposing.getByRole("status", { name: "Profit zone score" })).toHaveTextContent("2");
    expect(opposing.getByRole("status", { name: "Total odds-enhancer score" })).toHaveTextContent("-");
    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });

  test("should offer a strength dropdown and rating chips for the other factors", () => {
    render(
      <TradeForm
        form={baseForm()}
        onChange={() => { }}
        step={4}
        onBack={() => { }}
        onNext={() => { }}
        showAdvanced={false}
        onToggleAdvanced={() => { }}
        autoOpenTradeRisk={false}
        onToggleAutoOpenTradeRisk={() => { }}
      />,
    );

    const entry = within(screen.getByRole("region", { name: "Entry zone scorecard" }));
    const strength = entry.getByRole("button", { name: "Strength" });
    expect(strength).toHaveTextContent("1");
    fireEvent.click(strength);
    expect(screen.queryByRole("option", { name: "2" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "0" })).not.toBeInTheDocument();
    expect(screen.getByText("How did price leave the zone?")).toBeInTheDocument();
    expect(screen.getByText("Move out AND Breakout")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Best strength, 2 points" }));
    expect(screen.queryByText("How did price leave the zone?")).not.toBeInTheDocument();
    fireEvent.click(strength);
    expect(screen.getByText("How did price leave the zone?")).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByText("How did price leave the zone?")).not.toBeInTheDocument();
    fireEvent.click(strength);
    fireEvent.pointerDown(entry.getByText("Strength"));
    fireEvent.click(entry.getByText("Strength"));
    expect(screen.queryByText("How did price leave the zone?")).not.toBeInTheDocument();
    expect(entry.getByRole("button", { name: "Purity" })).toHaveTextContent("2");
    fireEvent.click(entry.getByRole("button", { name: "Purity" }));
    expect(screen.getByText("Has price returned to the zone?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Poor purity, 0 points" }));
    expect(screen.queryByText("Has price returned to the zone?")).not.toBeInTheDocument();
    expect(entry.getByRole("button", { name: "Time" })).toHaveTextContent("0.5");
  });

  test("given any factor unanswered: should disable the final action, even with the other two answered", () => {
    render(
      <TradeForm
        form={baseForm({ freshness: "" })}
        onChange={() => { }}
        step={4}
        onBack={() => { }}
        onNext={() => { }}
        showAdvanced={false}
        onToggleAdvanced={() => { }}
        autoOpenTradeRisk={false}
        onToggleAutoOpenTradeRisk={() => { }}
      />,
    );

    // Otherwise the auto-scored factors alone (curve + trend + profit zone,
    // up to 5) plus strength and time (up to 3) can clear 7 and qualify a
    // trade the user never finished scoring.
    expect(screen.getByRole("button", { name: /1 field left/i })).toBeDisabled();
  });

  test("given all three answered: should enable the final action", () => {
    render(
      <TradeForm
        form={baseForm()}
        onChange={() => { }}
        step={4}
        onBack={() => { }}
        onNext={() => { }}
        showAdvanced={false}
        onToggleAdvanced={() => { }}
        autoOpenTradeRisk={false}
        onToggleAutoOpenTradeRisk={() => { }}
      />,
    );

    expect(screen.getByRole("button", { name: /see my trade/i })).toBeEnabled();
  });
});
