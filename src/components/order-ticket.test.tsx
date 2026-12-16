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
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { buildTrade, type TradeInputs } from "@/lib/trade-builder";
import { OrderTicket } from "@/components/order-ticket";

// A valid long confirmation setup; override per case.
const longTrade: TradeInputs = {
  accountBalance: 2500,
  riskTolerancePct: 0.02,
  targetBufferPct: 0.75,
  targetMode: "percent",
  direction: "long",
  trend: "uptrend",
  timeframe: "daily",
  atr: 4,
  curveLow: 100,
  curveHigh: 130,
  entryProximal: 108,
  entryDistal: 106,
  targetProximal: 124,
  targetDistal: 126,
  strength: 1,
  time: 0.5,
  freshness: 2,
};

describe("given OrderTicket", () => {
  test("given a valid setup: should show the order", () => {
    const result = buildTrade(longTrade);
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText(/buy .* shares/i)).toBeInTheDocument();
  });

  test("given a confirmation entry: should rest the order 10¢ before the proximal", () => {
    const result = buildTrade(longTrade);
    expect(result.entryType).toBe("confirmation");
    render(<OrderTicket result={result} direction="long" />);
    expect(
      screen.getByText(/stop limit order 10¢ before the proximal line/i),
    ).toBeInTheDocument();
  });

  test("given a score below 7: should say the setup doesn't qualify", () => {
    // A sideways trend drops this setup to 6.5, a no-trade score.
    const result = buildTrade({ ...longTrade, trend: "sideways" });
    expect(result.entryType).toBe("no-trade");
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText(/the score is below 7/i)).toBeInTheDocument();
  });

  test("given a reward:risk below 3:1: should say the strategy rejects it", () => {
    const result = buildTrade({
      ...longTrade,
      strength: 2,
      time: 1,
      freshness: 2,
      entryProximal: 108,
      entryDistal: 106,
      targetProximal: 114,
      targetDistal: 116,
    });
    expect(result.blockedReason).toBe("reward-risk");
    render(<OrderTicket result={result} direction="long" />);
    // "You need a farther target" is unactionable without the shortfall: 2.9
    // and 1.2 are very different problems, so the copy states what it reaches.
    expect(screen.getByText(/only reaches 2.16:1/i)).toBeInTheDocument();
    expect(screen.getByText(/3:1 minimum/i)).toBeInTheDocument();
  });

  test("given a mechanical target past the opposing zone: should say 3:1 isn't reachable before it", () => {
    // Nothing is short of 3:1 here — the ratio target simply lands outside the
    // profit zone — so the copy must not quote a ratio it never computed.
    const result = buildTrade({
      ...longTrade,
      targetMode: "ratio",
      strength: 2,
      time: 1,
      freshness: 2,
      entryDistal: 107.5,
      targetProximal: 109.74,
      targetDistal: 111,
    });
    expect(result.blockedReason).toBe("reward-risk");
    expect(result.reachedRewardRisk).toBeUndefined();
    render(<OrderTicket result={result} direction="long" />);
    expect(
      screen.getByText(
        /can't reach a 3:1 reward-to-risk before the opposing zone/i,
      ),
    ).toBeInTheDocument();
  });

  test("given open risk over 6%: should say it pushes past 6% of balance", () => {
    const result = buildTrade({
      ...longTrade,
      accountBalance: 600,
      atr: 1,
      entryProximal: 13.24,
      entryDistal: 13,
      targetProximal: 15,
      targetDistal: 15.5,
      curveLow: 12,
      curveHigh: 18,
      openTradeRisk: 30,
    });
    expect(result.blockedReason).toBe("over-6pct");
    render(<OrderTicket result={result} direction="long" />);
    expect(
      screen.getByText(/would push your total open risk past 6%/i),
    ).toBeInTheDocument();
    // "Reduce the size" is unanswerable without the limit and the overage.
    expect(screen.getByText(/6% limit is \$36.00/i)).toBeInTheDocument();
    expect(screen.getByText(/\$30.00 already at risk/i)).toBeInTheDocument();
    expect(screen.getByText(/over\./i)).toBeInTheDocument();
  });

  test("given a qualifying score but zones too tight: should say there's no valid trade", () => {
    // Score qualifies (confirmation), but the buffered target can't clear the
    // entry, so buildTrade returns no order.
    const result = buildTrade({
      ...longTrade,
      atr: 0.5,
      entryProximal: 100,
      entryDistal: 99.99,
      targetProximal: 100.1,
      targetDistal: 101,
    });
    expect(result.entryType).toBe("confirmation");
    expect(result.order).toBeNull();
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText(/no valid trade here/i)).toBeInTheDocument();
  });

  test("given the risk budget can't cover one share: should say the position rounds to zero", () => {
    // Qualifying setup, but a $100 balance can't afford one share's risk.
    const result = buildTrade({ ...longTrade, accountBalance: 100 });
    expect(result.order).toBeNull();
    expect(result.blockedReason).toBe("risk-too-small");
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText(/rounds down to zero/i)).toBeInTheDocument();
  });

  test("given one share over the capital cap: should say it exceeds 50% of balance", () => {
    // One share ($60) is more than 50% of a $100 balance, so the capital cap
    // forces zero shares even though the risk budget could afford one.
    const result = buildTrade({
      accountBalance: 100,
      riskTolerancePct: 0.02,
      targetBufferPct: 0.75,
      targetMode: "percent",
      direction: "long",
      trend: "uptrend",
      timeframe: "daily",
      atr: 5,
      curveLow: 50,
      curveHigh: 80,
      entryProximal: 60,
      entryDistal: 59,
      targetProximal: 65,
      targetDistal: 66,
      strength: 2,
      time: 1,
      freshness: 2,
    });
    expect(result.blockedReason).toBe("capital-too-large");
    render(<OrderTicket result={result} direction="long" />);
    expect(
      screen.getByText(/more than 50% of your balance/i),
    ).toBeInTheDocument();
  });

  test("given a Decision Matrix veto: should say the setup isn't valid for the trend and curve", () => {
    // Supply zone mid-curve in an uptrend (row i): the matrix vetoes it.
    const result = buildTrade({
      ...longTrade,
      direction: "short",
      trend: "uptrend",
      entryProximal: 115,
      entryDistal: 117,
      targetProximal: 105,
      targetDistal: 103,
      strength: 2,
      time: 1,
      freshness: 2,
    });
    expect(result.objective).toBe("no-trade");
    expect(result.order).toBeNull();
    render(<OrderTicket result={result} direction="short" />);
    expect(
      screen.getByText(/isn't a valid setup for the current trend/i),
    ).toBeInTheDocument();
  });

  test("given percent mode: should show the buffer %, ATR, and stop buffer", () => {
    const result = buildTrade(longTrade);
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("Target buffer %")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Target buffer $")).toBeInTheDocument();
    expect(screen.getByText("$11.93")).toBeInTheDocument();
    expect(screen.getByText("Daily ATR")).toBeInTheDocument();
    expect(screen.getByText("$4.00")).toBeInTheDocument(); // atr: 4
    expect(screen.getByText("Stop buffer %")).toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
    expect(screen.getByText("Stop buffer $")).toBeInTheDocument();
    expect(screen.getByText("$0.08")).toBeInTheDocument(); // 4 x 2%, up to cent
    // On the built order the values sit under no muted container — only the
    // no-trade view greys them. This is the other side of the no-trade contrast.
    expect(
      screen.getByText("$0.08").closest(".text-muted-foreground"),
    ).toBeNull();
  });

  test('given "ratio" mode: should say "Mechanical 3:1" instead of a percentage', () => {
    const result = buildTrade({ ...longTrade, targetMode: "ratio" });
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("Mechanical 3:1")).toBeInTheDocument();
    expect(screen.queryByText("75%")).not.toBeInTheDocument();
    expect(screen.getByText("Target buffer $")).toBeInTheDocument();
    expect(screen.getByText("$6.54")).toBeInTheDocument();
  });

  test('given "auto" picking the mechanical target: should name Auto and the mechanical target', () => {
    // Zone at 115 -> the percentage side misses 3:1, so auto falls back to the
    // mechanical target. The line names Auto (per Eugene: show what was selected)
    // alongside what it landed on — distinct from a plain "ratio" mode.
    const result = buildTrade({
      ...longTrade,
      strength: 2,
      time: 1,
      freshness: 2,
      targetMode: "auto",
      targetProximal: 115,
      targetDistal: 117,
    });
    expect(result.math.targetBufferPct).toBeNull(); // confirms the mechanical won
    expect(result.math.targetBufferDollar).toBe(6.24);
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("Auto (Mechanical 3:1)")).toBeInTheDocument();
    expect(screen.getByText("$6.24")).toBeInTheDocument();
  });

  test("given a weekly income objective: should show the 10% stop buffer", () => {
    const result = buildTrade({
      ...longTrade,
      strength: 2,
      time: 1,
      freshness: 2,
      timeframe: "weekly",
    });
    expect(result.math.stopBufferPct).toBe(10); // confirms the fixture exercises weekly
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("Stop buffer %")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
  });

  test("given a Scenario 2 short XLT setup scoring 8.5: should show the scorecard's proximal limit order and ATR stop", () => {
    const result = buildTrade({
      accountBalance: 2500,
      riskTolerancePct: 0.02,
      targetBufferPct: 0.75,
      targetMode: "percent",
      direction: "short",
      trend: "downtrend",
      timeframe: "daily",
      atr: 4,
      curveLow: 100,
      curveHigh: 190,
      entryProximal: 122,
      entryDistal: 124,
      targetProximal: 106,
      targetDistal: 104,
      strength: 2,
      time: 0.5,
      freshness: 2,
    });
    expect(result.entryType).toBe("proximal");
    render(<OrderTicket result={result} direction="short" />);
    expect(screen.getByText(/limit order at the proximal line/i)).toBeInTheDocument();
    expect(screen.getByText("Stop buffer %")).toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
    expect(screen.queryByText("Fixed (XLT)")).not.toBeInTheDocument();
  });

  test("given a Scenario 2 short XLT setup scoring 7.5: should show a standard confirmation order", () => {
    const result = buildTrade({ ...{
      accountBalance: 2500,
      riskTolerancePct: 0.02,
      targetBufferPct: 0.75,
      targetMode: "percent",
      direction: "short",
      trend: "downtrend",
      timeframe: "daily",
      atr: 4,
      curveLow: 100,
      curveHigh: 190,
      entryProximal: 122,
      entryDistal: 124,
      targetProximal: 106,
      targetDistal: 104,
      strength: 2,
      time: 0.5,
      freshness: 2,
    }, strength: 1 });
    expect(result.entryType).toBe("confirmation");
    expect(result.order?.entry).toBe(121.9);
    render(<OrderTicket result={result} direction="short" />);
    expect(screen.getByText(/stop limit order 10¢ before the proximal line/i)).toBeInTheDocument();
  });

  test("given a regular confirmation entry: should not flag the entry or share count as estimates", () => {
    const result = buildTrade(longTrade);
    render(<OrderTicket result={result} direction="long" />);
    expect(
      screen.queryByText("Entry price and share count are estimates"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Entry price")).toBeInTheDocument();
  });

  test("given no trade: should still show the math in gray beside the reason", () => {
    // A sub-7 score produces no order, but Eugene wants the ATR and buffers
    // shown anyway. Auto never ran its comparison, so the line just names "Auto"
    // (what was selected) — no resolved buffer to append.
    const result = buildTrade({
      ...longTrade,
      strength: 0,
      time: 0,
      freshness: 0,
      targetMode: "auto",
    });
    expect(result.order).toBeNull();
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("No trade")).toBeInTheDocument();
    expect(screen.getByText("Daily ATR")).toBeInTheDocument();
    expect(screen.getByText("$4.00")).toBeInTheDocument(); // atr: 4
    expect(screen.getByText("Stop buffer $")).toBeInTheDocument();
    expect(screen.getByText("Target buffer %")).toBeInTheDocument();
    expect(screen.getByText("Auto")).toBeInTheDocument(); // the selected mode
    // The whole point of this view: the values are grayed, not just present. The
    // box greys them by inheritance, so assert the muted container wraps them.
    const box = screen.getByText("Behind the numbers").closest("div");
    expect(box).toHaveClass("text-muted-foreground");
    expect(box).toContainElement(screen.getByText("$0.08"));
    expect(box).toContainElement(screen.getByText("$4.00"));
  });

  test("given no trade in percent mode: should show the typed buffer in the gray box", () => {
    // Percent is the default mode, so this is the no-trade most users will hit —
    // and unlike auto it has a real buffer to show rather than a mode name.
    const result = buildTrade({ ...longTrade, trend: "sideways" });
    expect(result.order).toBeNull();
    render(<OrderTicket result={result} direction="long" />);
    const box = screen.getByText("Behind the numbers").closest("div");
    expect(box).toHaveClass("text-muted-foreground");
    expect(box).toContainElement(screen.getByText("75%"));
    expect(box).toContainElement(screen.getByText("$4.00"));
  });

  test('given a built "auto" order on the percentage side: should name Auto and its 80% ceiling', () => {
    // A real order where auto's comparison resolved to the 80% ceiling: the line
    // names the mode and what it landed on, never the bare "Auto" of a no-trade.
    const result = buildTrade({
      ...longTrade,
      strength: 2,
      time: 1,
      freshness: 2,
      targetMode: "auto",
    });
    expect(result.order).not.toBeNull();
    expect(result.math.targetBufferPct).toBe(80);
    expect(result.math.targetBufferDollar).toBe(12.8);
    render(<OrderTicket result={result} direction="long" />);
    expect(screen.getByText("Auto (80%)")).toBeInTheDocument();
    expect(screen.getByText("$12.80")).toBeInTheDocument();
  });
});
