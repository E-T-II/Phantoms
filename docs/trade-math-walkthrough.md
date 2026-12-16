# How the calculator reads a chart

Notes on what the Trade Builder actually does with the numbers you type into the Zones step: Supply distal, Supply proximal, Demand proximal, and Demand distal (entered top-down, the way they read on the chart). The example below is a long trade on a stock whose range runs from 100 to 130, a demand zone of 106 to 108, and a supply zone of 124 to 126. It assumes the setup scored 17 or higher, a proximal entry, so you buy right at Demand proximal (108).

![Vertical price chart from 100 to 130, with wholesale through 107.50, equilibrium strictly between 107.50 and 122.50, and retail from 122.50. The demand proximal at 108 is in equilibrium, with a stop at 105.92 and a target at 120 below the supply zone.](./price-map.svg)

## Two steps

It does two things, in order. First it scores the setup out of 20 to decide whether the trade is worth taking. If the score is high enough, it then works out the real order: entry, stop, target, and how many shares. If the score says no trade, it stops there and never builds an order. In the code that is `buildTrade`, which returns early with no order when the verdict is no trade.

## The range

You give it a price range (here 100 at the bottom, 130 at the top). Percentages are measured upward from the low:

- Wholesale: 25% or below, including 107.50.
- Equilibrium: strictly above 25% and below 75%, or strictly between 107.50 and 122.50.
- Retail: 75% or above, including 122.50.

The range factor is one quarter of the width: `(130 - 100) / 4 = 7.50`.
The shared boundaries are `low + factor` and `high - factor`. They are not
rounded before classifying a price. At 108, the entry is now in equilibrium;
at 122, it is still in equilibrium, not retail.

The idea is buy cheap, sell dear. On a long you want to be buying down in wholesale. On a short it flips, you want to be selling up in retail.

## Proximal and distal

Each zone is a box on the chart with two edges, and both are values you type in. The strategy names them **proximal** (the near edge, the one price reaches first) and **distal** (the far edge):

- A demand zone sits below price. Its top edge is **Demand proximal** (price reaches it first). Its bottom edge is **Demand distal** — your stop goes just past it.
- A supply zone sits above price. It's the mirror: its bottom edge is **Supply proximal** (the near edge); its top edge is **Supply distal** (the far edge).

This is fixed per zone, not per direction — a demand zone's near edge is always its top, a supply zone's near edge is always its bottom, whichever direction you're trading. You enter the four fields top-down as they appear on the chart: Supply distal, Supply proximal, Demand proximal, Demand distal.

## Two zones, not one

Easy thing to miss: the four price lines come from two different boxes. The demand zone at the bottom (106 to 108) is where you buy. The supply zone at the top (124 to 126) is what you aim for.

## The Decision Matrix

Alongside the scorecard, the Decision Matrix decides whether there's an order to build at all. It looks at three things you've already given it — which zone you're entering (demand or supply), where that zone sits on the curve (wholesale, equilibrium, or retail), and the trend — and resolves one of three verdicts: trade, no-trade, or "trade, but only if the profit zone is 5:1 or better."

A demand zone always aims long; a supply zone always aims short. The matrix's job is to veto that based on the combination of curve position and trend — not just outright fighting the trend, but also some sideways setups from the wrong end of the curve, and some counter-trend setups even from the middle.

For this example: a demand proximal at 108, sitting in equilibrium, in an uptrend. That's rule **l** from the README's eighteen-cell table — demand, equilibrium, uptrend — and it trades unconditionally, no profit-zone condition attached. Compare that to rule **f**, a demand entry in retail: that one only trades if the profit zone is 5:1 or better. Rule f is still trading with the trend (a long in an uptrend scores the full 4 trend points), but it's buying from the expensive upper quarter of the range, and needs extra room to be worth it.

If the matrix vetoes the setup, the scorecard still gets built and shown — the veto only blocks the order. The order ticket just says the zone isn't a valid setup for the current trend and curve position, with the opposite direction possibly qualifying instead. That's one of several ways to end up with "no trade": the matrix veto, a score under 14, the zones too tight for the target to clear the entry, the position rounding down to zero shares (risk budget can't cover one share, or one share exceeds the 50% capital cap), a reward:risk that can't reach 3:1, or this trade pushing total open risk past 6% of the balance. The last two are hard rules — the strategy rejects the trade outright rather than flagging it.

## The numbers on the diagram

- Demand proximal 108: the near edge of the demand zone, where you buy on this long.
- Demand distal 106: the far edge, the stop sits past it.
- Stop 105.92: just below Demand distal.
- Supply distal 126 and Supply proximal 124: the zone you're aiming for.
- Target 120: where you actually exit, most of the way up but before the zone.

### Why this entry scores well

108 (Demand proximal) sits in equilibrium, so it receives 1 of the 2 range points. A long entry at or below 107.50 would receive 2; an entry at or above 122.50 would receive 0. An entry at 122 is still equilibrium and receives 1.

### The stop

The stop sits past Demand distal by a buffer based on volatility:

```
buffer = ATR x 2% = 4 x 0.02 = 0.08
stop   = 106 - 0.08 = 105.92
```

Daily trades use 2% of ATR, weekly or longer use 10%. The gap here is tiny, so on the diagram the stop sits right up against the demand zone's distal line.

Risk per share is just entry minus stop: 108 - 105.92 = 2.08.

### The target

You exit before the supply zone, because that is where sellers turn up. The target is a set percentage of the way from your entry up to the near edge of the supply zone:

```
target = Demand proximal + (Supply proximal - Demand proximal) x 75%
       = 108 + (124 - 108) x 75% = 108 + 12 = 120
```

That 75% is the default. Advanced settings offer two other target modes: a **mechanical 3:1** (target set exactly 3x the per-share risk out from entry, `108 + 3 x 2.08 = 114.24` here), and **Auto**, which checks every buffer from 75% to 80% against the mechanical 3:1 and keeps whichever gives the higher reward:risk while still sitting before the supply zone — in practice that means 80% (`108 + 16 x 80% = 120.8` here) unless the mechanical target wins instead.

### Reward against risk

```
reward = 120 - 108 = 12
reward against risk = 12 / 2.08 = about 5.8 to 1
```

Well above the 3 to 1 minimum the strategy asks for.

If it had instead scored a confirmation entry (14 to just under 17), you would buy 10 cents higher at 108.10. That makes risk 2.18, reward 11.90, and reward against risk about 5.5 to 1.

## Where the inputs come from

The calculator does not work out the zone lines. You read them off the chart and type them in. How you draw the zone (which candles, body or wick) is part of the trading method, not the app.

## The full scorecard

The order math above assumed the setup scored 17 or higher. Here's where that number actually comes from: six odds enhancers, added up out of 20.

Three are scored automatically from what you've already entered:

- **Range — 1 point.** 108 sits in equilibrium. Wholesale scores 2, equilibrium 1, retail 0 for a long (mirrored for a short).
- **Trend — 4 points.** This is a long in an uptrend, trading with the trend. Uptrend scores 4, sideways 2, downtrend 0 for a long (mirrored for a short).
- **Profit zone — 4 points.** The demand zone's height (Demand proximal 108 - Demand distal 106 = 2) divides into the distance from Demand proximal to Supply proximal (124 - 108 = 16) eight times over, well past the 5:1 needed for the full 4 points. This is the same ratio the Decision Matrix checks for the marginal cells above.

The other three are your own read of the chart, selected as the strength, time, and purity ratings. The diagram has no candles to read these off, so for this worked example assume best strength, best time, and a prior retest piercing no more than half of the zone:

- **Strength — up to 4 points.** How sharply price left the zone. Scores 4, 2, or 0. Assumed here: 4.
- **Time — up to 2 points.** How little time price spent at the zone. Scores 2, 1, or 0. Assumed here: 2.
- **Purity — up to 4 points.** How far price has pierced the zone since it formed. Scores 4, 2, or 0. Assumed here: 2.

```
total = range + trend + profit zone + strength + time + purity
      = 1     + 4     + 4           + 4        + 2    + 2
      = 17
```

17 and up is a proximal entry — buy right at Demand proximal, which is the worked example above. 14 up to just under 17 is a confirmation entry, where you wait for price to drop into the zone and cross back out, with the order resting 10 cents outside Demand proximal — before the zone starts, so 108.10 for this long. Below 14, the strategy calls no trade regardless of what the Decision Matrix said.
