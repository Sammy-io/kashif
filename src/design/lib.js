import { useEffect, useState } from 'react';
import { useLanguage } from '../language/language-context.jsx';
import { buildPayments, forecastDates, forecastMonths } from '../calculation/payments.js';
import { summarizeRisk } from '../calculation/risk.js';
import { ammanBakeryNames } from '../demo/amman-bakery-names.js';
import { isUntouchedDemo } from '../demo/amman-bakery.js';
import { toForecastInput, forecastBusiness } from '../screens/try-decision/forecast-input.js';
import { monthName } from '../screens/try-decision/forecast-labels.js';
import { formatWholeDinars } from '../money/money.js';

export const FILS = 1000;
const iso = (text) => `\u2066${text}\u2069`;

// Both languages sit next to each other where they are used, so neither can go missing.
export function useT() {
  const { language } = useLanguage();
  const t = (en, ar) => (language === 'ar' ? ar : en);
  t.language = language;
  t.num = (fils) => iso(formatWholeDinars(fils));
  t.jod = (fils) => t(`${t.num(fils)} JOD`, `${t.num(fils)} دينار`);
  t.signed = (fils) => `${iso((fils < 0 ? '−' : '+') + formatWholeDinars(Math.abs(fils)))} ${t('JOD', 'دينار')}`;
  t.month = (month) => monthName(month.slice(0, 7), language);
  // Bar charts have no room for a full name.
  t.shortMonth = (month) => (language === 'ar' ? String(Number(month.slice(5, 7))) : t.month(month).slice(0, 3));
  t.day = (date) => `${Number(date.slice(8))}\u00a0${t.month(date)}`;
  t.date = (date) => `${t.day(date)} ${date.slice(0, 4)}`;
  return t;
}

// Demo names follow the language; names the owner typed stay as typed.
export function localize(business, language) {
  const nameOf = (line, own) => ammanBakeryNames[line.demoName]?.[language] ?? own;
  return {
    ...business,
    regularItems: business.regularItems.map((item) => ({ ...item, name: nameOf(item, item.name) })),
    checks: business.checks.map((check) => ({ ...check, who: nameOf(check, check.who) })),
  };
}

// Small records that belong to the screens, not to the forecast inputs.
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Still works until the page is closed.
    }
  }, [key, value]);
  return [value, setValue];
}

export function summarize(dailyBalances, limit) {
  const risk = summarizeRisk(dailyBalances, limit);
  return {
    ...risk,
    dailyBalances,
    daysBelow: dailyBalances.filter((day) => day.balance < limit).length,
    closing: dailyBalances.at(-1).balance,
  };
}

export function buildModel(business, language, bounced = []) {
  const named = localize(business, language);
  const usable = { ...named, checks: named.checks.filter((check) => !bounced.includes(check.id)) };
  const base = summarize(forecastBusiness(usable).dailyBalances, usable.safetyLimit);
  return {
    business: usable,
    all: named,
    limit: usable.safetyLimit,
    opening: usable.cashAtStart,
    months: forecastMonths(usable.firstMonth),
    dates: forecastDates(usable.firstMonth),
    payments: buildPayments(toForecastInput(usable)),
    example: isUntouchedDemo(business),
    // Editing the example keeps its sample history and dates until none of its lines are left.
    sample: [...business.regularItems, ...business.checks].some((line) => line.demoName),
    base,
  };
}

// "What if" on top of the forecast. A positive amount leaves the account, a negative one arrives.
export function withChanges(model, changes) {
  let running = 0;
  const byDate = {};
  for (const { date, amount } of changes) byDate[date] = (byDate[date] ?? 0) + amount;
  // Anything dated before the window starts counts on its first day.
  const days = model.base.dailyBalances.map(({ date, balance }) => {
    running += byDate[date] ?? 0;
    return { date, balance: balance - running };
  });
  return summarize(days, model.limit);
}

const onDay = (month, day) => `${month}-${String(Math.min(day, 28)).padStart(2, '0')}`;

export const equipmentChanges = (model, price, month, parts) => {
  const start = model.months.indexOf(month);
  const share = Math.floor(price / parts);
  return Array.from({ length: parts }, (_, i) => ({
    date: `${model.months[start + i] ?? model.months.at(-1)}-01`,
    amount: i === parts - 1 ? price - share * (parts - 1) : share,
  }));
};

// monthly is the whole cost of one hire, social security included.
export const hiringChanges = (model, monthly, startMonths) =>
  startMonths.flatMap((start) =>
    model.months.filter((month) => month >= start).map((month) => ({ date: onDay(month, model.business.salaryDay), amount: monthly })));

export const incomingCheques = (model) =>
  model.business.checks.filter((c) => c.direction === 'in' && model.months.includes(c.date.slice(0, 7)))
    .sort((a, b) => a.date.localeCompare(b.date));

export const bounceChanges = (cheques) => cheques.map((c) => ({ date: c.date, amount: c.amount }));

export function monthRows(model, result = model.base) {
  return model.months.map((month) => {
    const days = result.dailyBalances.filter((d) => d.date.startsWith(month));
    const flows = model.payments.filter((p) => p.date.startsWith(month));
    const total = (direction) => flows.filter((p) => p.direction === direction).reduce((sum, p) => sum + p.amount, 0);
    return {
      month,
      incoming: total('in'),
      outgoing: total('out'),
      lowest: Math.min(...days.map((d) => d.balance)),
      end: days.at(-1).balance,
    };
  });
}
