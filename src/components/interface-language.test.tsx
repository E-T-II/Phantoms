// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { StrictMode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/components/language-provider";
import { LanguageSelector } from "@/components/language-selector";
import { TradeForm } from "@/components/trade-form";
import { TradeBackupControls } from "@/components/trade-backup-controls";
import { TradeLogExport } from "@/components/trade-log-export";
import { PnlCalendar } from "@/components/pnl-calendar";
import { DecisionMatrix } from "@/components/decision-matrix";
import { SplashIntro } from "@/components/splash-intro";
import { XltChecklistDialog } from "@/components/xlt-checklist-dialog";
import { Disclaimer, DISCLAIMER, RANGE_GUIDANCE } from "@/lib/copy";
import type { FormState } from "@/components/trade-builder-app";
import { LANGUAGES, LANGUAGE_STORAGE_KEY } from "@/lib/languages";
import { translate, translateText } from "@/lib/translations";
import { xltScenario } from "@/lib/xlt-criteria";

const initialState: FormState = {
  ticker: "", accountBalance: "", riskTolerance: "2", targetBuffer: "75",
  targetMode: "percent", direction: "long", trend: "uptrend", timeframe: "daily",
  atr: "", curveLow: "", curveHigh: "", demandHigh: "", demandLow: "",
  supplyHigh: "", supplyLow: "", strength: "", time: "", freshness: "",
  opposingStrength: "", opposingTime: "", opposingFreshness: "",
  openTradeRisk: "0", xltAcknowledgement: "",
};

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.removeItem("tradebuilder-intro-shown");
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("splash keeps its full duration in Strict Mode and plays only once per session", () => {
  vi.useFakeTimers();
  const first = render(<StrictMode><SplashIntro /></StrictMode>);
  const splash = first.container.querySelector(".intro-splash");
  expect(splash).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(2599));
  expect(splash).toBeInTheDocument();
  expect(splash).not.toHaveClass("opacity-0");
  act(() => vi.advanceTimersByTime(1));
  expect(splash).toHaveClass("opacity-0");
  act(() => vi.advanceTimersByTime(699));
  expect(splash).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(1));
  expect(splash).not.toBeInTheDocument();
  first.unmount();

  const second = render(<StrictMode><SplashIntro /></StrictMode>);
  act(() => vi.advanceTimersByTime(50));
  expect(second.container.querySelector(".intro-splash")).toBeNull();
});

test.each(["en", "es", "ar", "he"] as const)("%s splash displays the theme-aware app logo", (code) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { container } = render(<LanguageProvider><SplashIntro /></LanguageProvider>);
  const logo = container.querySelector(".intro-splash img");
  expect(logo).toHaveAttribute("src", expect.stringContaining("TradePhantomsLogo.png"));
  expect(logo).toHaveAttribute("alt", "");
  expect(logo).toHaveClass("size-10", "invert", "dark:invert-0");
  expect(logo).toHaveStyle({ animation: "intro-pop 800ms cubic-bezier(.2,.7,.3,1) both" });
  expect(container).toHaveTextContent(translateText(code, "Trade Phantoms"));
});

test.each(["en", "es", "ar", "he"] as const)("%s displays updated XLT guidance in the checklist", async (code) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const scenario = xltScenario("supply", "retail", "uptrend");
  if (!scenario) throw new Error("Missing XLT scenario");
  const user = userEvent.setup();
  render(<LanguageProvider><XltChecklistDialog scenario={scenario} checked={new Set()} onToggle={vi.fn()} /></LanguageProvider>);
  await user.click(screen.getByRole("button"));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(translateText(code, scenario.description))).toBeInTheDocument();
  expect(within(dialog).getByText(translateText(code, scenario.items[3]))).toBeInTheDocument();
});

test("German decision matrix translates buy and sell positions while preserving highlighted scenarios", () => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "de");
  const { container } = render(
    <LanguageProvider><DecisionMatrix zoneType="supply" curve="retail" trend="downtrend" /></LanguageProvider>,
  );
  expect(screen.getAllByText("Verkaufsposition")).toHaveLength(6);
  expect(screen.getAllByText("Kaufposition")).toHaveLength(6);
  expect(container).not.toHaveTextContent(/Short-Position|Long-Position/);
  const highlighted = container.querySelectorAll("td.animate-pulse-ring");
  expect(highlighted).toHaveLength(1);
  expect(highlighted[0]).toHaveTextContent("Verkaufsposition");
});

test.each(LANGUAGES)("$name displays HTF range labels without percentages in the matrix", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { container } = render(<LanguageProvider><DecisionMatrix embedded /></LanguageProvider>);
  const rows = [...container.querySelectorAll("tbody tr")];
  for (const [index, label] of [
    [0, "Range High"],
    [1, "Range Middle"],
    [2, "Range Low"],
  ] as const) {
    const heading = rows[index].querySelector("td")!;
    expect(heading).toHaveTextContent(translateText(code, "HTF"));
    expect(heading).toHaveTextContent(translateText(code, label));
    expect(heading).not.toHaveTextContent("%");
    if (code !== "en") expect(translateText(code, label)).not.toBe(label);
  }
  expect(container).toHaveTextContent(translateText(code, RANGE_GUIDANCE));
});

test.each(LANGUAGES)("$name shows the external trend quiz only on the Trend step", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const label = "Trend Quiz";
  const name = `${translateText(code, label)} ${translateText(code, "(opens in a new tab)")}`;
  const change = vi.fn();
  const form = (step: number) => (
    <LanguageProvider><TradeForm form={initialState} onChange={change} step={step}
      onBack={vi.fn()} onNext={vi.fn()} showAdvanced={false} onToggleAdvanced={vi.fn()}
      autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} /></LanguageProvider>
  );
  const { rerender } = render(form(2));
  const link = screen.getByRole("link", { name });
  expect(link).toHaveAttribute("href", "https://suzel.com");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  if (code !== "en") expect(translateText(code, label)).not.toBe(label);
  if (code === "ar" || code === "he") expect(document.documentElement.dir).toBe("rtl");
  expect(change).not.toHaveBeenCalled();
  rerender(form(1));
  expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
});

test.each(LANGUAGES)("$name displays Consolidation while retaining the sideways value", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const change = vi.fn();
  const form = (trend: FormState["trend"]) => (
    <LanguageProvider><TradeForm form={{ ...initialState, trend }} onChange={change} step={2}
      onBack={vi.fn()} onNext={vi.fn()} showAdvanced={false} onToggleAdvanced={vi.fn()}
      autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} /></LanguageProvider>
  );
  const { rerender } = render(form("uptrend"));
  const label = translateText(code, "Consolidation");
  if (code === "es") expect(label).toBe("Consolidación");
  fireEvent.click(screen.getByRole("radio", { name: label }));
  expect(change).toHaveBeenCalledWith(expect.objectContaining({ trend: "sideways" }));
  rerender(form("sideways"));
  expect(screen.getByRole("radio", { name: label })).toHaveAttribute("aria-checked", "true");
});

test("switching languages translates the real form, instructions, footer, and backup dialog without altering inputs", async () => {
  const user = userEvent.setup();
  const form = { ...initialState, ticker: "SHORT", accountBalance: "1500" };
  const change = vi.fn();
  render(
    <LanguageProvider>
      <LanguageSelector />
      <LanguageProvider>
        <TradeForm form={form} onChange={change} step={0} onBack={vi.fn()} onNext={vi.fn()}
          showAdvanced={false} onToggleAdvanced={vi.fn()} autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} />
        <TradeBackupControls form={form} tradeLog={[]} onRestore={vi.fn()} />
      </LanguageProvider>
      <Disclaimer />
    </LanguageProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Language preference" }));
  await user.selectOptions(screen.getByRole("combobox"), "es");
  await user.click(screen.getByRole("button", { name: translate("es", "closeLanguage") }));
  expect(screen.getByRole("heading", { name: translateText("es", "Pre-steps") })).toBeInTheDocument();
  expect(screen.getByText(translateText("es", "Your balance with your broker, used for all risk limits"))).toBeInTheDocument();
  expect(screen.getByLabelText(translateText("es", "Ticker symbol"))).toHaveValue("SHORT");
  expect(screen.getByLabelText(translateText("es", "Account balance ($)"))).toHaveValue("1,500");
  expect(screen.getAllByText(translateText("es", DISCLAIMER))).toHaveLength(2);
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: translateText("es", "Backup and restore") }));
  expect(screen.getByRole("dialog")).toHaveAccessibleName(translateText("es", "Backup and restore"));
  expect(screen.getByText(translateText("es", "Restore backup"))).toBeInTheDocument();
});

test.each(LANGUAGES)("$name displays the education disclaimer without the strategy link", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { container } = render(<LanguageProvider><Disclaimer /></LanguageProvider>);
  expect(container).toHaveTextContent(translateText(code, DISCLAIMER));
  expect(container.querySelector("a")).not.toBeInTheDocument();
});

test("a real validation error is translated while the trade's values remain untouched", () => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
  render(<LanguageProvider><TradeForm form={{ ...initialState, curveLow: "120", curveHigh: "100" }}
    onChange={vi.fn()} step={1} onBack={vi.fn()} onNext={vi.fn()} showAdvanced={false}
    onToggleAdvanced={vi.fn()} autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} /></LanguageProvider>);
  expect(screen.getByText(translateText("es", "Range low must be below range high."))).toBeInTheDocument();
});

test.each(LANGUAGES)("$name is applied to real form labels, instructions, and validation", ({ code }) => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  const { unmount } = render(<LanguageProvider><TradeForm form={initialState}
    onChange={vi.fn()} step={0} onBack={vi.fn()} onNext={vi.fn()} showAdvanced={false}
    onToggleAdvanced={vi.fn()} autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} /></LanguageProvider>);
  expect(screen.getByLabelText(translateText(code, "Account balance ($)"))).toBeInTheDocument();
  expect(screen.getByText(translateText(code, "Your balance with your broker, used for all risk limits"))).toBeInTheDocument();
  unmount();
  render(<LanguageProvider><TradeForm form={{ ...initialState, curveLow: "120", curveHigh: "100" }}
    onChange={vi.fn()} step={1} onBack={vi.fn()} onNext={vi.fn()} showAdvanced={false}
    onToggleAdvanced={vi.fn()} autoOpenTradeRisk={false} onToggleAutoOpenTradeRisk={vi.fn()} /></LanguageProvider>);
  expect(screen.getByText(translateText(code, "Range low must be below range high."))).toBeInTheDocument();
});

test("Arabic and Hebrew use right-to-left layout, and returning to English restores left-to-right", async () => {
  const user = userEvent.setup();
  render(<LanguageProvider><LanguageSelector /></LanguageProvider>);
  await user.click(screen.getByRole("button", { name: "Language preference" }));
  for (const language of ["ar", "he", "en"]) {
    await user.selectOptions(screen.getByRole("combobox"), language);
    expect(document.documentElement.lang).toBe(language);
    expect(document.documentElement.dir).toBe(language === "en" ? "ltr" : "rtl");
  }
});

test("print labels and calendar month names follow the selected interface language", async () => {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
  const user = userEvent.setup();
  render(<LanguageProvider><TradeLogExport entries={[]} /><PnlCalendar outcomes={[]} /></LanguageProvider>);
  expect(screen.getByRole("button", { name: translateText("es", "Print / Save PDF") })).toBeInTheDocument();
  expect(screen.getByLabelText(translateText("es", "Printable trade log"))).toHaveTextContent(translateText("es", "Profit/Loss"));
  await user.click(screen.getByRole("button", { name: translateText("es", "P&L Analysis") }));
  expect(within(screen.getByRole("dialog")).getByRole("table")).toHaveAccessibleName(
    new Date().toLocaleDateString("es", { month: "long", year: "numeric" }),
  );
});
