// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/components/language-provider";
import { StrengthReference } from "@/components/strength-reference";
import { TimeReference } from "@/components/time-reference";
import { FreshnessReference } from "@/components/freshness-reference";
import { ComputedEnhancerReference, type ComputedEnhancer } from "@/components/computed-enhancer-reference";
import { LANGUAGES, LANGUAGE_STORAGE_KEY } from "@/lib/languages";
import { oddsIllustrations } from "@/lib/odds-illustrations";
import { oddsIllustrationTranslations, translateIllustration } from "@/lib/odds-illustration-translations";
import { translateText } from "@/lib/translations";
import { IllustrationText } from "@/components/illustration-text";
import { RANGE_GUIDANCE } from "@/lib/copy";
import { curveScore, profitZoneScore, trendScore } from "@/lib/trade-builder";

afterEach(() => window.localStorage.clear());

function coordinates(svg: SVGSVGElement) {
  return [...svg.querySelectorAll("rect, path, line, g")].map((element) => [
    element.tagName,
    [...element.attributes].filter(({ name }) => name !== "aria-label").map(({ name, value }) => [name, value]),
  ]);
}

test.each(LANGUAGES)("$name announces the current Strength and Time scores for both setups", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  for (const [Reference, message] of [
    [StrengthReference, "Strength reference for a {0}: Best equals 4 for move out and breakout, Good equals 2 for move out only or breakout only, and Poor equals 0 for neither."],
    [TimeReference, "Time reference for a {0}: Best equals 2 for one to three basing candles, Good equals 1 for four to six basing candles, and Poor equals 0 for more than six basing candles."],
  ] as const) {
    for (const [direction, setup] of [
      ["long", "Demand Buy Setup (Long)"],
      ["short", "Supply Sell Setup (Short)"],
    ] as const) {
      const { unmount } = render(<LanguageProvider><Reference direction={direction} /></LanguageProvider>);
      const name = translateText(code, message, [translateText(code, setup)]);
      expect(screen.getByRole("img")).toHaveAccessibleName(name);
      expect(name).toContain(translateText(code, setup));
      expect(name).not.toContain("{0}");
      if (code !== "en") expect(name).not.toContain(message.split("{0}")[0]);
      unmount();
    }
  }
});

test("Spanish Strength description distinguishes departure and breakout scores", () => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
  render(<LanguageProvider><StrengthReference direction="short" /></LanguageProvider>);
  expect(screen.getByRole("img")).toHaveAccessibleName(
    "Referencia de fuerza para Venta en zona de oferta (corto): Mejor equivale a 4 por salida de la zona y ruptura, Bueno equivale a 2 solo por salida o solo por ruptura, y Débil equivale a 0 si no ocurre ninguna.",
  );
});

test.each(LANGUAGES)("$name has every illustration message with unchanged thresholds and placeholders", ({ code }) => {
  const source = oddsIllustrationTranslations.en;
  const translated = oddsIllustrationTranslations[code];
  expect(translated).toHaveLength(source.length);
  translated.forEach((text, index) => {
    expect(text.trim()).not.toBe("");
    expect(text.match(/\{\d+\}/g)).toEqual(source[index].match(/\{\d+\}/g));
    expect(text.replace(/\{\d+\}/g, "").match(/\d+/g)).toEqual(source[index].replace(/\{\d+\}/g, "").match(/\d+/g));
    if (code !== "en") expect(text).not.toBe(source[index]);
  });
  for (const illustration of Object.values(oddsIllustrations)) {
    for (const line of [...illustration.labels.flatMap(({ lines }) => lines), ...illustration.headings.flat()]) {
      expect(translateIllustration(code, line).trim()).not.toBe("");
    }
  }
  for (const value of ["0", "0.5", "1", "2"]) {
    expect(translateIllustration(code, `Good = ${value}`)).toBe(`${translateText(code, "Good")} = ${value}`);
  }
  expect(translateIllustration(code, "> 8 out of 10")).toContain("> 8");
  expect(translateIllustration(code, "7–8 out of 10")).toContain("7–8");
  expect(translateIllustration(code, "< 7 out of 10")).toContain("< 7");
});

test.each(LANGUAGES.filter(({ code }) => code !== "en"))("$name preserves all judged candle and selection coordinates and numeric choices", async ({ code }) => {
  const user = userEvent.setup();
  for (const Reference of [StrengthReference, TimeReference, FreshnessReference]) {
    const scores = Reference === TimeReference ? [2, 1, 0] : [4, 2, 0];
    for (const direction of ["long", "short"] as const) {
      for (const selected of scores) {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
        const english = render(<LanguageProvider><Reference direction={direction} selected={selected} onSelect={vi.fn()} /></LanguageProvider>);
        const expected = coordinates(english.container.querySelector("svg")!);
        english.unmount();
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
        const onSelect = vi.fn();
        const localized = render(<LanguageProvider><Reference direction={direction} selected={selected} onSelect={onSelect} /></LanguageProvider>);
        const svg = localized.container.querySelector("svg")!;
        expect(coordinates(svg)).toEqual(expected);
        expect(svg).toHaveTextContent(translateText(code, "Best"));
        const buttons = screen.getAllByRole("button");
        await user.click(buttons[scores.indexOf(selected)]);
        expect(onSelect).toHaveBeenLastCalledWith(selected);
        localized.unmount();
      }
    }
  }
});

test.each(LANGUAGES)("$name highlights the two Best time basing candles for the target zone", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { container } = render(
    <LanguageProvider><TimeReference direction="short" selected={1} onSelect={vi.fn()} /></LanguageProvider>,
  );
  const panels = container.querySelectorAll('g[role="button"]');
  const bestHighlight = panels[0].querySelector('rect[fill="#fb744c"][fill-opacity="0.45"]');
  expect(bestHighlight).toHaveAttribute("x", "150");
  expect(bestHighlight).toHaveAttribute("y", "82");
  expect(bestHighlight).toHaveAttribute("width", "22");
  expect(bestHighlight).toHaveAttribute("height", "32");
  expect(panels[1].querySelector('rect[x="150"][y="82"][width="27"][height="32"]')).toBeNull();
  expect(panels[2].querySelector('rect[x="150"][y="82"][width="27"][height="32"]')).toBeNull();
});

test.each(LANGUAGES.filter(({ code }) => code !== "en"))("$name overlays the photo references without moving the selection border or checkmark", async ({ code }) => {
  const user = userEvent.setup();
  for (const enhancer of ["trend", "profitZone", "total"] as ComputedEnhancer[]) {
    for (const direction of ["long", "short"] as const) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
      const english = render(<LanguageProvider><ComputedEnhancerReference enhancer={enhancer} direction={direction} score={1} /></LanguageProvider>);
      await user.click(screen.getByRole("button"));
      const expected = coordinates(screen.getByRole("dialog").querySelector("svg[data-selected-option]")!);
      english.unmount();
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
      const localized = render(<LanguageProvider><ComputedEnhancerReference enhancer={enhancer} direction={direction} score={1} /></LanguageProvider>);
      await user.click(screen.getByRole("button"));
      const dialog = screen.getByRole("dialog");
      const overlay = dialog.querySelector(`svg[data-illustration-language="${code}"]`)!;
      const src = dialog.querySelector("img")!.getAttribute("src")!;
      const labels = [
        ...oddsIllustrations[src].labels.flatMap(({ lines }) => lines),
        ...oddsIllustrations[src].headings.flat(),
      ];
      expect([...overlay.querySelectorAll("text")].map((text) => text.textContent)).toEqual(
        labels.map((line) => translateIllustration(code, line)),
      );
      expect(coordinates(dialog.querySelector("svg[data-selected-option]")!)).toEqual(expected);
      expect(dialog.querySelector("svg[data-selected-option] image")).toBeNull();
      expect(dialog.querySelectorAll("button")).toHaveLength(1);
      localized.unmount();
    }
  }
});

test.each(LANGUAGES)("$name shows quarter-range geometry without mirroring either direction", async ({ code }) => {
  const user = userEvent.setup();
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  for (const direction of ["long", "short"] as const) {
    const reference = render(<LanguageProvider><ComputedEnhancerReference enhancer="curve" direction={direction} score={1} /></LanguageProvider>);
    await user.click(screen.getByRole("button"));
    const dialog = screen.getByRole("dialog");
    const svg = dialog.querySelector("svg[data-range-reference]")!;
    expect(svg).toHaveAttribute("direction", "ltr");
    expect(svg).toHaveAttribute("data-selected-option", "Good = 1");
    expect([...svg.querySelectorAll('rect[fill="#50363c"]')].map((node) => node.getAttribute("height"))).toEqual(["28", "28", "28"]);
    expect([...svg.querySelectorAll('rect[fill="#3e4050"]')].map((node) => node.getAttribute("height"))).toEqual(["56", "56", "56"]);
    expect([...svg.querySelectorAll('rect[fill="#3e3156"]')].map((node) => node.getAttribute("height"))).toEqual(["28", "28", "28"]);
    expect(svg).toHaveTextContent(translateText(code, "equilibrium"));
    expect(dialog.querySelector("figcaption")).toHaveTextContent(translateText(code, RANGE_GUIDANCE));
    expect(dialog.querySelector("img")).toBeNull();
    reference.unmount();
  }
});

test.each([2, 1, 0])("the range reference highlights the %s-point panel", async (score) => {
  const user = userEvent.setup();
  render(<LanguageProvider><ComputedEnhancerReference enhancer="curve" direction="long" score={score} /></LanguageProvider>);
  await user.click(screen.getByRole("button"));
  const svg = screen.getByRole("dialog").querySelector("svg[data-range-reference]")!;
  expect(svg).toHaveAttribute("data-selected-option", score === 2 ? "Best = 2" : score === 1 ? "Good = 1" : "Poor = 0");
  expect(svg.querySelectorAll('rect[stroke="#fb744c"]')).toHaveLength(1);
});

test.each(LANGUAGES)("$name shows and highlights the current computed scores in both setups", async ({ code }) => {
  const user = userEvent.setup();
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  for (const direction of ["long", "short"] as const) {
    const trend = direction === "long" ? ["uptrend", "sideways", "downtrend"] as const : ["downtrend", "sideways", "uptrend"] as const;
    const range = direction === "long" ? ["wholesale", "equilibrium", "retail"] as const : ["retail", "equilibrium", "wholesale"] as const;
    for (const [enhancer, scores, headings] of [
      ["trend", trend.map((value) => trendScore(value, direction)), ["Best = 4", "Good = 2", "Poor = 0"]],
      ["curve", range.map((value) => curveScore(value, direction)), ["Best = 2", "Good = 1", "Poor = 0"]],
      ["profitZone", [5, 3, 2].map(profitZoneScore), ["Best = 4", "Good = 2", "Poor = 0"]],
    ] as const) {
      for (const [index, score] of scores.entries()) {
        const reference = render(<LanguageProvider><ComputedEnhancerReference enhancer={enhancer} direction={direction} score={score} /></LanguageProvider>);
        await user.click(screen.getByRole("button"));
        const dialog = screen.getByRole("dialog");
        const selection = dialog.querySelector("svg[data-selected-option]")!;
        expect(selection).toHaveAttribute("data-selected-option", headings[index]);
        const graphic = enhancer === "curve" ? selection : dialog.querySelector("svg[data-illustration-language]")!;
        for (const heading of headings) {
          expect(graphic).toHaveTextContent(enhancer === "curve" ? translateText(code, heading) : translateIllustration(code, heading));
        }
        const selectedHeading = enhancer === "curve"
          ? translateText(code, headings[index])
          : translateIllustration(code, headings[index]);
        const highlightedText = [...graphic.querySelectorAll("text")].find((text) => text.textContent?.includes(selectedHeading));
        expect(highlightedText).toHaveAttribute("fill", "#fb744c");
        const image = dialog.querySelector('[role="img"], img')!;
        const accessibleName = image.getAttribute("aria-label") ?? image.getAttribute("alt");
        expect(accessibleName).toContain(translateText(code, direction === "long" ? "Demand Buy Setup (Long)" : "Supply Sell Setup (Short)"));
        if (enhancer === "trend") {
          const summary = "Best = 4 when the zone is with the trend, Good = 2 when price is moving sideways, Poor = 0 when the zone is against the trend.";
          expect(accessibleName).toContain(translateText(code, summary));
          if (code !== "en") expect(translateText(code, summary)).not.toBe(summary);
        }
        if (enhancer === "profitZone") {
          expect(accessibleName).toContain("≥ 5:1");
          expect(accessibleName).toContain("< 5:1");
          expect(accessibleName).toContain("< 3:1");
        }
        reference.unmount();
      }
    }
  }
});

test("English vector text keeps its original attributes without translated fitting or direction overrides", () => {
  for (const Reference of [StrengthReference, TimeReference, FreshnessReference]) {
    const { container, unmount } = render(<LanguageProvider><Reference direction="long" /></LanguageProvider>);
    expect(container.querySelector("text[textLength], text[lengthAdjust], text[direction], text[style]")).toBeNull();
    for (const zone of [...container.querySelectorAll("text")].filter((text) => text.textContent === "DZ")) {
      expect(zone).not.toHaveAttribute("data-max-width");
    }
    unmount();
  }
});

test("text fitting includes glyph overhang rather than measuring only the advance width", () => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "hi");
  const { container, rerender } = render(<LanguageProvider><svg><IllustrationText maxWidth={60}>Risk</IllustrationText></svg></LanguageProvider>);
  const text = container.querySelector("text")!;
  text.getComputedTextLength = vi.fn(() => 54);
  text.getBBox = vi.fn(() => new DOMRect(0, 0, 58, 20));
  rerender(<LanguageProvider><svg><IllustrationText maxWidth={57}>Risk</IllustrationText></svg></LanguageProvider>);
  expect(Number(text.getAttribute("textLength"))).toBeCloseTo(54 * 57 / 58);
  expect(text).toHaveAttribute("lengthAdjust", "spacingAndGlyphs");
  cleanup();
});

test.each(["ar", "he"])("%s isolates numeric comparisons, ranges and scores from right-to-left wording", (code) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { container } = render(<LanguageProvider><svg><IllustrationText maxWidth={200}>
    {translateIllustration(code === "ar" ? "ar" : "he", "> 8 out of 10")}
  </IllustrationText></svg></LanguageProvider>);
  const comparison = [...container.querySelectorAll("tspan")].find((element) => element.textContent === "> 8")!;
  expect(comparison).toHaveAttribute("direction", "ltr");
  expect(comparison).toHaveStyle({ unicodeBidi: "isolate" });
  expect(container.querySelector("text")).toHaveTextContent(translateIllustration(code === "ar" ? "ar" : "he", "> 8 out of 10"));
});
