# Step 1 — Set the curve on the HTF

> **Status:** outline

## Must cover

- [ ] Zone the HTF supply and demand using the five-step process.
- [ ] Take the **distal** lines of those two zones — not the proximal ones — as
      the curve high and curve low.
- [ ] Calculate the boundaries as low + 25% of the range width and
      high − 25% of the range width, without rounding before classification.
- [ ] Name them: **wholesale** (25% or below), **equilibrium** (strictly above
      25% and below 75%), **retail** (75% or above).
- [ ] Why distal lines define the range: they are the extremes price has
      actually reached.
- [ ] The purpose of the curve — it answers "am I buying cheap or expensive?"
      and feeds both the curve odds enhancer and the Decision Matrix.

## Worked example

- [ ] Curve low 100, curve high 130.
- [ ] Wholesale through 107.50, equilibrium strictly between 107.50 and
      122.50, retail from 122.50 upward.
- [ ] A demand proximal at 107.50 sits in wholesale — the good side for a long.
- [ ] Entries at 108 and 122 both sit in equilibrium.
- [ ] The same entry at 122.50 would sit in retail and score zero for a long.

## Edge cases

- [ ] Exactly 25% belongs to **wholesale**; exactly 75% belongs to **retail**.
- [ ] What to do when the HTF range is very wide or very narrow.
- [ ] When to re-set the curve as the HTF develops.

## Notes

Implemented by `locateOnCurve()` in `src/lib/trade-builder.ts`.
