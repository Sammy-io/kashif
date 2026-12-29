// Turns days and fils into positions on the drawing. No React here, so it can be tested alone.

const MIN_MONTH_LABEL_WIDTH = 90;

// Roughly the space a 14px label takes. Exact measuring is not needed to keep labels apart.
const LABEL_WIDTH = 170;
const LABEL_RISE = 14;
const LABEL_DROP = 5;

export const chartSpace = {
  height: 320,
  side: 8,
  top: 28,
  // Room under the lowest point for its label, above the month names.
  belowLine: 34,
  monthNames: 28,
};

// Time starts at the right edge in Arabic. Only positions are flipped, never the
// drawing itself, because flipping the drawing would also reverse its words.
function createTimeScale(dayCount, width, isRightToLeft) {
  const usable = width - chartSpace.side * 2;
  return (dayIndex) => {
    const distance = (dayIndex / (dayCount - 1)) * usable;
    return isRightToLeft ? width - chartSpace.side - distance : chartSpace.side + distance;
  };
}

// Zero and the safety limit are always in view, so the height of the line means something.
function createMoneyScale(balances, safetyLimit) {
  const highest = Math.max(...balances, safetyLimit, 1);
  const lowest = Math.min(...balances, 0);
  const bottom = chartSpace.height - chartSpace.monthNames - chartSpace.belowLine;
  return (fils) =>
    bottom - ((fils - lowest) / (highest - lowest)) * (bottom - chartSpace.top);
}

// Cuts the line exactly where it crosses the limit. A day on the limit is safe.
export function splitAtLimit(balances, safetyLimit) {
  const isBelow = (balance) => balance < safetyLimit;
  const parts = [{ isBelow: isBelow(balances[0]), points: [{ day: 0, fils: balances[0] }] }];

  for (let day = 1; day < balances.length; day++) {
    const before = balances[day - 1];
    const after = balances[day];
    if (isBelow(before) !== isBelow(after)) {
      const crossing = {
        day: day - 1 + (safetyLimit - before) / (after - before),
        fils: safetyLimit,
      };
      parts.at(-1).points.push(crossing);
      parts.push({ isBelow: isBelow(after), points: [crossing] });
    }
    parts.at(-1).points.push({ day, fils: after });
  }
  return parts;
}

// Start and end follow the page direction in SVG text too, so this works both ways.
function labelAnchor(dayIndex, dayCount) {
  const share = dayIndex / (dayCount - 1);
  if (share < 1 / 3) return 'start';
  return share > 2 / 3 ? 'end' : 'middle';
}

// Under the dot, or just under the limit if the dotted line would run through the words.
function placeLowestLabel(lowestY, limitY) {
  const y = lowestY + 24;
  const isCrossed = limitY > y - LABEL_RISE && limitY < y + LABEL_DROP;
  return isCrossed ? limitY + 18 : y;
}

// The four corners of the dotted line are tried, and the one that covers the least of
// the cash line wins. On a phone a very busy line can still pass behind the words.
function placeLimitLabel({ points, limitY, lowest }) {
  const firstX = points[0].x;
  const lastX = points.at(-1).x;
  const isInside = (x, edgeX) => Math.abs(x - edgeX) < LABEL_WIDTH;

  const spots = [limitY - 8, limitY + 20].flatMap((y) => [
    { y, x: lastX, anchor: 'end' },
    { y, x: firstX, anchor: 'start' },
  ]);

  const cost = ({ x, y }) => {
    const covered = points.slice(1).filter((point, index) => {
      const before = points[index];
      const isBeside = isInside(point.x, x) || isInside(before.x, x);
      const isLevel =
        Math.min(point.y, before.y) < y + LABEL_DROP &&
        Math.max(point.y, before.y) > y - LABEL_RISE;
      return isBeside && isLevel;
    }).length;
    const hitsLowestLabel = isInside(lowest.x, x) && Math.abs(lowest.labelY - y) < 20;
    return covered + (hitsLowestLabel ? points.length : 0);
  };

  return spots.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best));
}

function placeMonths(dailyBalances, xOfDay, width) {
  const firstDays = dailyBalances.flatMap(({ date }, index) =>
    date.endsWith('-01') ? [index] : [],
  );
  // On a phone six names would touch, so every second month is named.
  const step = width / firstDays.length < MIN_MONTH_LABEL_WIDTH ? 2 : 1;

  return firstDays.map((firstDay, index) => ({
    month: dailyBalances[firstDay].date.slice(0, 7),
    startX: xOfDay(firstDay),
    hasName: index % step === 0,
  }));
}

export function layOutChart({ dailyBalances, baselineBalances, lowestDay, safetyLimit, width, isRightToLeft }) {
  const balances = dailyBalances.map((day) => day.balance);
  const xOfDay = createTimeScale(balances.length, width, isRightToLeft);
  const baseline = baselineBalances?.map((day) => day.balance) ?? [];
  const yOfMoney = createMoneyScale([...balances, ...baseline], safetyLimit);
  const lowestIndex = dailyBalances.findIndex((day) => day.date === lowestDay.date);
  const limitY = yOfMoney(safetyLimit);
  const zeroY = yOfMoney(0);
  const lowestY = yOfMoney(lowestDay.balance);
  const lowest = {
    x: xOfDay(lowestIndex),
    y: lowestY,
    labelY: placeLowestLabel(lowestY, limitY),
    isBelow: lowestDay.balance < safetyLimit,
    anchor: labelAnchor(lowestIndex, balances.length),
  };
  const points = balances.map((balance, day) => ({ x: xOfDay(day), y: yOfMoney(balance) }));

  const toPath = (points) =>
    points
      .map(({ day, fils }, index) => {
        const command = index === 0 ? 'M' : 'L';
        return `${command}${xOfDay(day).toFixed(2)},${yOfMoney(fils).toFixed(2)}`;
      })
      .join('');

  return {
    baselinePath: baseline.length ? toPath(baseline.map((fils, day) => ({ day, fils }))) : null,
    lineParts: splitAtLimit(balances, safetyLimit).map(({ isBelow, points }) => ({
      isBelow,
      path: toPath(points),
    })),
    lowest,
    limit: { y: limitY, label: placeLimitLabel({ points, limitY, lowest }) },
    // Too close to the limit, the two labels would touch and the limit matters more.
    zero: { y: zeroY, x: points.at(-1).x, hasLabel: zeroY - limitY > 20 },
    months: placeMonths(dailyBalances, xOfDay, width),
  };
}
