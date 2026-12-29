import type { Cheque, Decision, KashifData } from '../src';
const J = 1000;
/** The example bakery from docs/data-model.md, whose answers were worked out by hand by the team. */
export function docsBakery(): KashifData {
  const base = { category: 'x', repeat: 'monthly' as const, status: 'expected' as const };
  const q = (id: string, dir: 'in' | 'out', amount: number, day: string): Cheque[] =>
    [1, 2, 3, 4, 5, 6].map((m) => ({ id: `${id}${m}`, dir, amount: amount * J, due: `2027-0${m}-${day}`, number: '1', party: id, status: 'pending', notes: '' }));
  return {
    version: 1, scenarios: [],
    business: { name: 'Docs bakery', type: '', city: '', balance: 10000 * J, balanceDate: '2027-01-01', safety: 2000 * J, isDemo: false },
    assumptions: { sscRate: 14.25, sscCeiling: 3733 * J, salaryDay: 5 },
    txns: [
      { ...base, id: 'sales', dir: 'in', amount: 150 * J, date: '2027-01-01', description: 'sales', repeat: 'daily' },
      { ...base, id: 'rent', dir: 'out', amount: 900 * J, date: '2027-01-01', description: 'rent' },
      { ...base, id: 'pay', dir: 'out', amount: 1700 * J, date: '2027-01-05', description: 'salaries' },
      { ...base, id: 'power', dir: 'out', amount: 650 * J, date: '2027-01-10', description: 'power' },
    ],
    cheques: [...q('market', 'in', 3000, '25'), ...q('flour', 'out', 3600, '15')],
  };
}
export const oven = (date = '2027-01-01', parts = 1): Decision => ({ kind: 'equipment', name: 'Oven', price: 4500 * J, date, method: 'cash', parts });
export const worker: Decision = { kind: 'hire', salary: 350 * J, count: 1, date: '2027-01-01', sscRate: 14.25, other: 0, setup: 0 };
export const bounce: Decision = { kind: 'bounce', refId: 'market1', amount: 3000 * J, date: '2027-01-25', fee: 0 };
