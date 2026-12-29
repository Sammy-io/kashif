import { describe, expect, it } from 'vitest';
import { actualCash, addMonths, buildAlerts, compareResults, demoData, findAlternatives, firstPayday, forecast, hireCost, obligation, settleCheque, splitAmount, validateDecision, type Decision } from '../src';
import { bounce, docsBakery, oven, worker } from './docs-bakery';

describe('answers worked out by hand in docs/data-model.md', () => {
  // The docs round to whole dinars; the worker costs 399.875 a month.
  const rows: [string, Decision[], string, number, boolean][] = [
    ['nothing', [], '2027-01-15', 5400, true],
    ['oven in January', [oven()], '2027-01-15', 900, false],
    ['oven in March', [oven('2027-03-01')], '2027-03-15', 2050, true],
    ['oven in 3 parts', [oven('2027-01-01', 3)], '2027-03-15', 2050, true],
    ['worker', [worker], '2027-01-15', 5000, true],
    ['January cheque bounces', [bounce], '2027-02-15', 3200, true],
    ['worker and bounce', [worker, bounce], '2027-03-15', 2350, true],
    ['oven and bounce', [oven(), bounce], '2027-02-15', -1300, false],
    ['oven and worker', [oven(), worker], '2027-01-15', 500, false],
    ['all three', [oven(), worker, bounce], '2027-03-15', -2150, false],
  ];
  it.each(rows)('%s', (_, decisions, date, amount, safe) => {
    const r = forecast(docsBakery(), decisions);
    expect(r.lowest.date).toBe(date);
    expect(Math.round(r.lowest.balance / 1000)).toBe(amount);
    expect(r.firstBreach === null).toBe(safe);
  });
  it('matches the month-by-month table', () => {
    const jod = (d: Decision[], k: 'low' | 'close') => forecast(docsBakery(), d).months.map((m) => m[k] / 1000);
    expect(jod([], 'low')).toEqual([5400, 6200, 6550, 7350, 8000, 8800]);
    expect(jod([], 'close')).toEqual([10800, 11150, 11950, 12600, 13400, 14050]);
    expect(jod([oven()], 'low')).toEqual([900, 1700, 2050, 2850, 3500, 4300]);
    expect(jod([oven()], 'close')).toEqual([6300, 6650, 7450, 8100, 8900, 9550]);
  });
  it('offers waiting until March, and says so when nothing is safe', () => {
    const plans = (others: Decision[]) => findAlternatives(docsBakery(), oven(), others).filter((a) => a.kind === 'wait' || a.kind === 'split');
    expect(plans([]).find((a) => a.kind === 'wait')).toMatchObject({ solves: true, vars: { date: '2027-03-01' } });
    expect(plans([]).find((a) => a.kind === 'split')?.solves).toBe(true);
    expect(plans([bounce]).some((a) => a.solves && a.kind === 'wait')).toBe(false);
  });
});

describe('forecast rules', () => {
  it('opening + in - out = closing, and months join up', () => {
    const d = demoData('2026-12-29');
    for (const s of [[], ...d.scenarios.map((x) => [x.decision])]) {
      const r = forecast(d, s);
      let prev = d.business.balance;
      for (const m of r.months) {
        expect(m.open).toBe(prev);
        expect(m.open + m.in - m.out).toBe(m.close);
        prev = m.close;
      }
      expect(r.months).toHaveLength(6);
    }
  });
  it('never changes the records it is given', () => {
    const d = demoData('2026-12-29');
    const before = JSON.stringify(d);
    const first = forecast(d);
    for (const s of d.scenarios) { forecast(d, [s.decision]); findAlternatives(d, s.decision); }
    expect(JSON.stringify(d)).toBe(before);
    expect(forecast(d)).toEqual(first);
  });
  it('exactly on the limit is safe, one fils below is not', () => {
    const d = docsBakery();
    expect(forecast({ ...d, business: { ...d.business, safety: 5_400_000 } }).firstBreach).toBeNull();
    expect(forecast({ ...d, business: { ...d.business, safety: 5_400_001 } }).firstBreach?.short).toBe(1);
  });
  it('late money in is not counted; money still owed is', () => {
    const d = docsBakery();
    const extra = { id: 'z', category: 'x', repeat: 'none' as const, status: 'expected' as const, amount: 100_000, date: '2026-12-01', description: 'z' };
    const end = forecast(d).endBalance;
    expect(forecast({ ...d, txns: [...d.txns, { ...extra, dir: 'in' }] }).endBalance).toBe(end);
    expect(forecast({ ...d, txns: [...d.txns, { ...extra, dir: 'out' }] }).endBalance).toBe(end - 100_000);
    expect(forecast({ ...d, txns: [...d.txns, { ...extra, dir: 'out', status: 'done' }] }).endBalance).toBe(end);
  });
  it('clearing a cheque moves it to actual cash without counting it twice', () => {
    const d = docsBakery();
    const today = '2027-01-25';
    const cleared = { ...d, cheques: d.cheques.map((c) => (c.id === 'market1' ? settleCheque(c, 'cleared', today) : c)) };
    expect(actualCash(cleared, today)).toBe(13_000_000);
    expect(forecast(cleared).endBalance).toBe(forecast(d).endBalance);
  });
  it('two decisions on the same cheque remove it only once', () => {
    const d = docsBakery();
    const delay: Decision = { kind: 'delay', refId: 'market1', amount: 3_000_000, date: '2027-01-25', days: 30 };
    expect(forecast(d, [bounce, delay]).endBalance).toBe(forecast(d, [bounce]).endBalance);
    expect(forecast(d, [delay]).endBalance).toBe(forecast(d).endBalance);
  });
});

describe('pieces', () => {
  it('handles short months and leap years', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
    expect(firstPayday('2027-01-10', 5)).toBe('2027-02-05');
    expect(firstPayday('2027-02-01', 31)).toBe('2027-02-28');
  });
  it('a payday on the 31st returns to the 31st after February', () => {
    const d = docsBakery();
    const r = forecast({ ...d, assumptions: { ...d.assumptions, salaryDay: 31 } }, [worker]);
    expect(r.payments.filter((p) => p.source === 'decision').map((p) => p.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']);
  });
  it('splits without losing a fils', () => expect(splitAmount(1_000_000, 3)).toEqual([333_333, 333_333, 333_334]));
  it('adds the employer share, up to the ceiling', () => {
    const a = docsBakery().assumptions;
    const w = worker as Extract<Decision, { kind: 'hire' }>;
    expect(hireCost(w, a).monthly).toBe(399_875);
    expect(hireCost({ ...w, salary: 5_000_000 }, a).ssc).toBe(Math.round(3_733_000 * 0.1425));
  });
  it('counts instalments that fall after the forecast', () => {
    expect(obligation(docsBakery(), [oven('2027-05-01', 3)])).toMatchObject({ inWindow: 3_000_000, later: 1_500_000, total: 4_500_000 });
  });
  it('rejects bad input', () => {
    const d = docsBakery();
    expect(validateDecision({ ...oven(), price: NaN } as Decision, d)).toHaveProperty('price');
    expect(validateDecision(oven('2029-01-01'), d)).toHaveProperty('date');
    expect(validateDecision({ ...bounce, refId: 'gone' } as Decision, d)).toHaveProperty('refId');
    expect(validateDecision(oven(), d)).toEqual({});
  });
});

describe('demo story holds whichever month it is opened in', () => {
  it.each(Array.from({ length: 24 }, (_, i) => addMonths('2026-12-29', i)))('%s', (today) => {
    const d = demoData(today);
    const get = (id: string) => forecast(d, [d.scenarios.find((s) => s.id === id)!.decision]);
    expect(forecast(d).risk).toBe('safe');
    const now = get('s_oven_now');
    expect(now.firstBreach).not.toBeNull();
    // Every month end looks fine: only a daily forecast shows the problem.
    expect(now.months.every((m) => m.close > d.business.safety)).toBe(true);
    expect(get('s_oven_parts').firstBreach).toBeNull();
    expect(compareResults(now, get('s_oven_parts')).winner).toBe('b');
    expect(get('s_bounce').firstBreach).not.toBeNull();
    const alts = findAlternatives(d, d.scenarios[0]!.decision);
    expect(alts.some((a) => a.solves && a.kind === 'split')).toBe(true);
    for (const a of alts) expect(forecast(d, a.decisions).firstBreach === null).toBe(a.solves);
    expect(buildAlerts(d, today).length).toBeGreaterThan(2);
  });
});
