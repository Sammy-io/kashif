# Data model

Nouns, what each one holds, and how they connect.

## What we store

**Business** (one only)
- cash at the start
- safety limit: the least cash the owner wants to keep
- first month of the forecast
- Social Security rate paid by the employer, 14.25% unless changed
- salary day, the 5th unless changed

**Regular item** (many per Business)
- name
- direction: money in or money out
- amount
- how often: every day, or once a month
- day of the month, if monthly

**Check** (many per Business)
- who it is from or to
- direction: coming to me, or written by me
- amount
- date on the check

**Decision** (up to three switched on, one of each kind)
- kind: buy, hire, or check bounces
- on or off
- for buy: what it is, price, month, pay at once or in 3 parts
- for hire: monthly salary before deductions, first salary month
- for check bounces: which incoming Check

**Language**: Arabic or English

## What we work out and never store

**Dated payment**: a date, an amount, in or out, and what it is for. Regular items, checks and decisions all become dated payments. The forecast only ever adds up dated payments. A new kind of decision only needs to say which payments it adds or removes.

**Daily balance**: the cash at the end of each day for 6 months.

**Result**: the lowest day and its amount, the first day below the safety limit, how much is missing, and the lowest amount in each month.

**Safer plan**: the same purchase, moved or split, with its own Result.

## How they connect

- A Business has many Regular items and many Checks.
- A Decision never edits a Business, a Regular item or a Check. It only adds or removes dated payments in the forecast.
- A "check bounces" Decision points to one Check that is coming in.

## How the forecast is worked out

1. The forecast covers 6 full calendar months, from the 1st of the first month.
2. Cash at the start is the balance before anything happens on day 1.
3. Each day, add all money in and take away all money out. The balance at the end of the day is what counts.
4. Money that comes in every day counts every calendar day, including Fridays.
5. If a month is too short for the chosen day, use its last day.
6. A check counts on the date written on it. A bounced check never arrives during the 6 months.
7. A purchase is paid on the 1st of the chosen month. Three parts are paid on the 1st of that month and the next two. Any rounding goes in the last part.
8. A new worker costs salary plus the employer's Social Security: 350 x 1.1425 = 399.875 JOD a month, paid on the salary day. The worker's own 7.5% comes out of the 350, so it is not an extra cost.
9. Exactly on the safety limit is safe. One fils below is not.
10. Show whole dinars. Decide safe or not safe on the exact amount.

## How the safer plan is found

It only runs when "buy" is on and some day is below the safety limit. Other decisions that are on stay on.

- **Wait:** try each later month in order. Offer the first one where all 6 months are safe.
- **Pay in 3 parts:** start in the month the owner chose. Offer it only if all 6 months are safe. If fewer than 3 months are left, do not offer it.
- If both work, show both. If neither works, say so plainly.
- If the business is below the limit even without the purchase, say that first.

## Amman bakery demo

Example numbers, not from a real bakery. First month January 2027.

| Item | In or out | Amount (JOD) | When |
|---|---|---|---|
| Cash at the start | | 10,000 | 1 January |
| Safety limit | | 2,000 | |
| Counter sales | in | 150 | every day |
| Supermarket checks | in | 3,000 each | 25th, January to June (6 checks) |
| Rent | out | 900 | 1st |
| Salaries, Social Security included | out | 1,700 | 5th |
| Electricity and gas | out | 650 | 10th |
| Flour supplier checks | out | 3,600 each | 15th, January to June (6 checks) |

Decisions to try: oven 4,500 JOD in January, worker at 350 JOD a month from January, the January supermarket check bounces.

## Correct answers

| What is on | Lowest day | Lowest amount | Safe? | Suggested plan |
|---|---|---|---|---|
| Nothing | 15 January | 5,400 | Yes | |
| Oven in January | 15 January | 900 | No | Wait until March, or pay in 3 parts |
| Oven in March | 15 March | 2,050 | Yes | |
| Oven in 3 parts from January | 15 March | 2,050 | Yes | |
| Worker | 15 January | 5,000 | Yes | |
| January check bounces | 15 February | 3,200 | Yes | |
| Worker + check bounces | 15 March | 2,350 | Yes | |
| Oven in January + check bounces | 15 February | -1,300 | No | Neither plan is safe |
| Oven in January + worker | 15 January | 500 | No | Neither plan is safe |
| All three | 15 March | -2,150 | No | Neither plan is safe |

Month by month, for checking the line:

| | Jan | Feb | Mar | Apr | May | Jun |
|---|---|---|---|---|---|---|
| Nothing, lowest | 5,400 | 6,200 | 6,550 | 7,350 | 8,000 | 8,800 |
| Nothing, month end | 10,800 | 11,150 | 11,950 | 12,600 | 13,400 | 14,050 |
| Oven in January, lowest | 900 | 1,700 | 2,050 | 2,850 | 3,500 | 4,300 |
| Oven in January, month end | 6,300 | 6,650 | 7,450 | 8,100 | 8,900 | 9,550 |

The last two rows are the reason we count every day. The month ends look fine while January and February are not.

If anyone changes a demo number, both answer tables must be worked out again.
