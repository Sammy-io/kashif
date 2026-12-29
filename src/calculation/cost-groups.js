// Which kind of cost a line is. An explicit group wins; otherwise the name gives a hint.
export const COST_GROUPS = ['rent', 'salaries', 'utilities', 'supplier', 'other'];

const HINTS = [
  ['rent', /\brent\b|إيجار|ايجار/i],
  ['salaries', /salar|wage|payroll|رواتب|راتب/i],
  ['utilities', /electric|power|\bgas\b|water|utilit|كهرب|غاز|مي(?:اه|ّ)|ماء/i],
  ['supplier', /suppl|flour|ingredient|stock|مور[ّد]|طحين|بضاعة|مواد/i],
];

export function costGroupOf(item) {
  if (COST_GROUPS.includes(item.group)) return item.group;
  return HINTS.find(([, pattern]) => pattern.test(item.name ?? ''))?.[0] ?? 'other';
}

/** A check the owner wrote is a supplier payment unless it says otherwise. */
export const checkGroupOf = check => (COST_GROUPS.includes(check.group) ? check.group : 'supplier');
