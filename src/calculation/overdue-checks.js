// Customer checks that were due before the forecast starts and have not arrived yet.
// The longer we have waited, the more likely it is that the money never comes.

const DAY_MS = 86_400_000;
const FIRST_LATE_DAY = 7; // A late check arrives 7 to 30 days after its date, the same as in futures.js.
const LAST_LATE_DAY = 30;
const LATE_DAYS = LAST_LATE_DAY - FIRST_LATE_DAY + 1;

/** Only checks marked outstanding count. Any other old check is already inside the cash the owner typed. */
export function overdueChecks(checks, firstDate) {
  return (checks ?? []).filter(check => check.outstanding && check.direction === 'in' && check.date < firstDate).map(check => {
    const waited = Math.round((Date.parse(`${firstDate}T00:00:00Z`) - Date.parse(`${check.date}T00:00:00Z`)) / DAY_MS);
    const earliest = Math.max(FIRST_LATE_DAY, waited);
    return { check, waited, earliest, daysLeft: Math.max(0, LAST_LATE_DAY - earliest + 1) };
  });
}

/** The chance it never comes, now that we know it has not come yet (Bayes' rule). */
export function neverComes({ daysLeft }, { late, returned }) {
  if (daysLeft === 0) return 1;
  const stillLate = (late * daysLeft) / LATE_DAYS;
  return returned + stillLate > 0 ? returned / (returned + stillLate) : 0;
}

/** Days into the forecast when it arrives. pick is a random number from 0 to 1. */
export const arrivalDay = ({ earliest, waited, daysLeft }, pick) => earliest + Math.floor(pick * daysLeft) - waited;
