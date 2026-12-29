# Tickets

Built in this order across 5 team members. After 04 the app has a spine: load the demo and see the line.

## Team roles

| Member | Responsibility |
|---|---|
| Member 1 | Website interface |
| Member 2 | Forecasting and risk detection |
| Member 3 | Financial records and database |
| Member 4 | Scenario simulator and alternative recommendation engine |
| Member 5 | Integration, testing and pitch |

## Ticket assignment

| # | Ticket | Owner | Support / Review | Needs | Status |
|---|---|---|---|---|---|
| 01 | Project skeleton | Member 1 | Member 5 (hosting) | | to do |
| 02 | Forecast calculation | Member 2 | Member 5 (Excel check) | | to do |
| 03 | My money screen and demo | Member 3 | | 01 | to do |
| 04 | Forecast line | Member 2 | Member 1 (RTL/UI review) | 02, 03 | to do |
| 05 | Three decisions | Member 4 | Member 3 (saving state) | 02, 04 | to do |
| 06 | Safer plan | Member 4 | | 05 | to do |
| 07 | Compare and print | Member 1 | | 06 | to do |
| 08 | Empty, loading and error states | Member 1 + Member 3 | Member 5 (QA) | 03, 04, 05, 07 | to do |
| 09 | Polish and freeze | Member 5 | All members | all | to do |

## Parallel waves

- **Wave 1 (start immediately):** Member 1 builds 01 (skeleton), Member 2 builds 02 (forecast calculation), Member 3 builds 03's `storage/` layer and demo data, Member 4 prepares 05/06 calculation specs and tests, and Member 5 sets up hosting, locks the shared JS data contract, and runs the Excel check for 02.
- **Wave 2 (spine):** Member 3 wires 03 (My money UI), Member 2 builds 04 (Forecast line), and Member 1 starts 07's Compare layout and print CSS with mock data.
- **Wave 3 (core value):** Member 4 builds 05 (Three decisions) and 06 (Safer plan), and Member 1 wires live data into 07.
- **Wave 4 (harden and freeze):** Member 1 (UI states) and Member 3 (validation and storage recovery) complete 08, then Member 5 leads 09 (polish, cross-device Arabic/English QA, recordings, tag and freeze).

## When

Day 2 is final presentations and judging, so day 1 is the only full building day, and it also has workshops and mentors.

| When | Goal |
|---|---|
| Monday 28 December, tonight | 01 to 04 |
| Tuesday 29, 9:00 to 17:00 | 05 to 07, plus whatever mentors ask for |
| Tuesday evening | 08 and 09, then freeze |
| Wednesday 30 | No new features. Rehearse and present |

## If we run late, cut in this order

1. The small chart on Compare (keep the two columns)
2. The hire decision
3. The printed page

Never cut: the demo button, the line, buying the oven, the bounced check, the safer plan, Arabic.

## When a mentor asks for a change

Write it as ticket 10, 11 and so on before touching code, with the same three parts: Why, Done when, Touches. If it is a new kind of decision, first write which dated payments it adds or removes.

## Where we are now

Overwrite this at the end of every ticket.

- Done: planning files, 5-member ticket split
- Next: Wave 1 (01, 02, 03 storage/demo, 05/06 calc prep, hosting & data contract)
- Watch out: five decisions in decisions.md still need a yes from the team
