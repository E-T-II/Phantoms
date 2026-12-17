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

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CurveZone, Trend, ZoneType } from "@/lib/trade-builder";
import { useLanguage } from "@/components/language-provider";
import { RANGE_GUIDANCE } from "@/lib/copy";

const cellClasses =
    "border border-slate-300 bg-white px-2 py-2 text-center text-sm text-slate-900 first:font-semibold first:text-left dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

const headerCellClasses =
    "border border-slate-300 bg-slate-100 px-2 py-2 text-center text-[8px] leading-snug uppercase tracking-[0.18em] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 whitespace-normal break-normal";

const itfHeaderCellClasses =
    `${headerCellClasses} border-b border-slate-300 dark:border-slate-700`;

const accentCellClasses =
    "border border-slate-300 bg-slate-100 px-2 py-2 text-center text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

/*const pulseStyles = `
  @keyframes pulse-ring {
    0%, 100% { 
            outline: 1px solid rgba(37, 99, 235, 1);
            outline-offset: -1px;
      box-shadow: inset 0 0 10px 3px rgba(37, 99, 235, 0.35);
    }
    50% { 
            outline: 1px solid rgba(37, 99, 235, 0);
            outline-offset: -1px;
      box-shadow: inset 0 0 0px 0px rgba(37, 99, 235, 0);
    }
  }
  .animate-pulse-ring {
    animation: pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
`;*/

const pulseStyles = `
  @keyframes pulse-ring {
    0%, 100% { 
      box-shadow: inset 0 0 10px 3px rgba(37, 99, 235, 0.35);
      border: 1px solid rgba(37, 99, 235, 1);
    }
    50% { 
      box-shadow: inset 0 0 0px 0px rgba(37, 99, 235, 0);
      border: 1px solid rgba(37, 99, 235, 0);
    }
  }
  .animate-pulse-ring::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    animation: pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
`;

// Column index: supply = cols 0-2, demand = cols 3-5; trend = down/sideways/up
const ZONE_COL: Record<ZoneType, number> = { supply: 0, demand: 3 };
const TREND_COL: Record<Trend, number> = { downtrend: 0, sideways: 1, uptrend: 2 };
const CURVE_ROW: Record<CurveZone, number> = { retail: 0, equilibrium: 1, wholesale: 2 };

interface DecisionMatrixProps {
    zoneType?: ZoneType;
    curve?: CurveZone;
    trend?: Trend;
    highlights?: Array<{ zoneType: ZoneType; curve: CurveZone; trend: Trend }>;
    embedded?: boolean;
}

function cell(classes: string, highlighted: boolean): string {
    return highlighted
        ? classes + " relative animate-pulse-ring"
        : classes;
}

export function DecisionMatrix({ zoneType, curve, trend, highlights, embedded = false }: DecisionMatrixProps) {
  const { text: tx } = useLanguage();
    const colOffset = zoneType != null ? ZONE_COL[zoneType] + (trend != null ? TREND_COL[trend] : -1) : -1;
    const activeRow = curve != null ? CURVE_ROW[curve] : -1;

    function isActive(row: number, col: number): boolean {
        if (row === activeRow && col === colOffset) return true;
        return highlights?.some(({ zoneType: highlightedZone, curve: highlightedCurve, trend: highlightedTrend }) =>
            row === CURVE_ROW[highlightedCurve] &&
            col === ZONE_COL[highlightedZone] + TREND_COL[highlightedTrend],
        ) ?? false;
    }

    const content = (
        <>
            <style>{pulseStyles}</style>
            <CardContent className="overflow-x-auto">
                <p className="mb-3 text-xs text-muted-foreground">{tx(RANGE_GUIDANCE)}</p>
                <div className="w-full overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700">
                    <table className="w-full border-collapse table-fixed rounded-2xl">
                        <thead>
                            <tr>
                                <th className={headerCellClasses} rowSpan={2}>
                                    <div className="flex h-full flex-col items-center justify-between gap-2 py-2">
                                        <span className="block text-center text-sm font-semibold uppercase tracking-[0.18em] text-slate-700 dark:text-slate-200">{tx("Zone")}</span>
                                        <span className="block border-t border-slate-300 pt-2 text-center text-[10px] uppercase tracking-[0.18em] text-slate-600 dark:border-slate-700 dark:text-slate-300">{tx("Trend")}</span>
                                    </div>
                                </th>
                                <th className={headerCellClasses} colSpan={3}>
                                    <span className="text-rose-600 text-xs">{tx("LTF Supply")}</span>
                                </th>
                                <th className={headerCellClasses} colSpan={3}>
                                    <span className="text-emerald-700 text-xs">{tx("LTF Demand")}</span>
                                </th>
                            </tr>
                            <tr>
                                <th className={itfHeaderCellClasses}>
                                    <span className="text-rose-600">
                                        <span className="sm:hidden">{tx("ITF Down")}<br />{tx("trend")}</span>
                                        <span className="hidden sm:inline">{tx("ITF Downtrend")}</span>
                                    </span>
                                </th>
                                <th className={itfHeaderCellClasses}><span className="sm:hidden">{tx("ITF Side")}<br />{tx("ways")}</span><span className="hidden sm:inline">{tx("ITF Sideways")}</span></th>
                                <th className={itfHeaderCellClasses}><span className="text-emerald-700"><span className="sm:hidden">{tx("ITF Up")}<br />{tx("trend")}</span><span className="hidden sm:inline">{tx("ITF Uptrend")}</span></span></th>
                                <th className={itfHeaderCellClasses}>
                                    <span className="text-rose-600">
                                        <span className="sm:hidden">{tx("ITF Down")}<br />{tx("trend")}</span>
                                        <span className="hidden sm:inline">{tx("ITF Downtrend")}</span>
                                    </span>
                                </th>
                                <th className={itfHeaderCellClasses}><span className="sm:hidden">{tx("ITF Side")}<br />{tx("ways")}</span><span className="hidden sm:inline">{tx("ITF Sideways")}</span></th>
                                <th className={itfHeaderCellClasses}><span className="text-emerald-700"><span className="sm:hidden">{tx("ITF Up")}<br />{tx("trend")}</span><span className="hidden sm:inline">{tx("ITF Uptrend")}</span></span></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className={accentCellClasses}>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{tx("HTF")}</div>
                                    <div className="font-semibold text-rose-600 dark:text-rose-400">{tx("Range High")}</div>
                                    <div dir="ltr" className="text-xs">{tx("≥ 75%")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(0, 0))}><span className="font-semibold text-rose-700">{tx("Short")}</span></td>
                                <td className={cell(cellClasses, isActive(0, 1))}><span className="font-semibold text-rose-700">{tx("Short")}</span></td>
                                <td className={cell(cellClasses, isActive(0, 2))}>
                                    <div><span className="font-semibold text-rose-700">{tx("Short")}</span></div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{tx("XLT")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(0, 3))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(0, 4))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(0, 5))}>
                                    <div><span className="font-semibold text-emerald-700">{tx("Long")}<span className="text-xl">*</span></span></div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{tx("XLT")}</div>
                                </td>
                            </tr>
                            <tr>
                                <td className={accentCellClasses}>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{tx("HTF")}</div>
                                    <div className="font-semibold text-slate-900 dark:text-slate-100">{tx("Range Middle")}</div>
                                    <div dir="ltr" className="text-xs">{tx("> 25%, < 75%")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(1, 0))}><span className="font-semibold text-rose-700">{tx("Short")}</span></td>
                                <td className={cell(cellClasses, isActive(1, 1))}><span className="font-semibold text-rose-700">{tx("Short")}</span></td>
                                <td className={cell(cellClasses, isActive(1, 2))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(1, 3))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(1, 4))}><span className="font-semibold text-emerald-700">{tx("Long")}</span></td>
                                <td className={cell(cellClasses, isActive(1, 5))}><span className="font-semibold text-emerald-700">{tx("Long")}</span></td>
                            </tr>
                            <tr>
                                <td className={accentCellClasses}>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{tx("HTF")}</div>
                                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">{tx("Range Low")}</div>
                                    <div dir="ltr" className="text-xs">{tx("≤ 25%")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(2, 0))}>
                                    <div className="flex flex-col items-center"><span className="font-semibold text-rose-700">{tx("Short")}<span className="text-xl">*</span></span></div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{tx("XLT")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(2, 1))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(2, 2))}>{tx("No action")}</td>
                                <td className={cell(cellClasses, isActive(2, 3))}>
                                    <div><span className="font-semibold text-emerald-700">{tx("Long")}</span></div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{tx("XLT")}</div>
                                </td>
                                <td className={cell(cellClasses, isActive(2, 4))}><span className="font-semibold text-emerald-700">{tx("Long")}</span></td>
                                <td className={cell(cellClasses, isActive(2, 5))}><span className="font-semibold text-emerald-700">{tx("Long")}</span></td>
                            </tr>
                        </tbody>
                    </table>
                    <div className="mt-4">
                        <p className="ml-4 text-xs text-slate-500 dark:text-slate-400">
                            <span className="text-xl">*</span>{tx("Only if Profit Zone ≥ 5:1")}</p>
                    </div>
                </div>
            </CardContent>
        </>
    );

    return embedded ? content : (
        <Card>
            <CardHeader>
                <CardTitle>{tx("Decision Matrix")}</CardTitle>
            </CardHeader>
            {tx(content)}
        </Card>
    );
}
