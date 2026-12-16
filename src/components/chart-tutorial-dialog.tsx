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

"use client";

import { Dialog } from "@base-ui/react/dialog";
import { CirclePlay, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChartTutorial } from "@/components/chart-tutorial";
import { useLanguage } from "@/components/language-provider";

// A play button that opens a short animated walkthrough of which chart lines
// map to the Zones-step fields.
export function ChartTutorialButton({
  curveHigh,
  curveLow,
}: {
  curveHigh?: string;
  curveLow?: string;
}) {
  const { text: tx } = useLanguage();
  return (
    <Dialog.Root>
      <Dialog.Trigger
        render={<Button variant="ghost" size="sm" className="text-muted-foreground" />}
      >
        <CirclePlay aria-hidden />{tx("How to read your chart")}</Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(34rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-card p-5 shadow-lg outline-none transition-all data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-sm font-medium">{tx("How to read your chart")}</Dialog.Title>
            <Dialog.Close
              render={<Button variant="ghost" size="icon-sm" aria-label={tx("Close")} />}
            >
              <X aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{tx("An animated walkthrough of the chart lines you enter on the Zones step: the range high and low, and the demand and supply zones.")}</Dialog.Description>
          <ChartTutorial
            curveHigh={curveHigh}
            curveLow={curveLow}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
