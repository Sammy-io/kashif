# Requirements

Every number below comes from the Amman bakery demo in data-model.md.

## Must do

**R1 The owner can enter their money picture, or load the bakery demo in one tap.**
It holds cash, safety limit, usual money in and out, and post-dated checks.
Done when: tapping "Load Amman bakery demo" fills everything in one tap, any value can then be edited, and refreshing the page keeps the edits.

**R2 The owner can see their cash for the next 6 months against their safety limit.**
The line is worked out for every day, not only month ends.
Done when: the untouched demo shows its lowest day as 15 January at 5,400 JOD, and the end of June at 14,050 JOD.

**R3 The owner can try three decisions, alone or together.**
Buy equipment, hire a worker, a check bounces.
Done when: the line updates without a page reload, and each result in the "Correct answers" table in data-model.md matches.

**R4 When a day drops below the safety limit, Kashif shows which day and looks for a safer plan.**
It tries waiting for a later month, and paying in 3 monthly parts.
Done when: buying the oven in January shows 15 January at 900 JOD and offers "Wait until March" and "Pay 1,500 a month for 3 months". When the January supermarket check also bounces, it says that neither plan is safe.

**R5 The owner can compare their decision with the safer plan and print it.**
Done when: both plans show side by side with their lowest day and lowest amount, and the printed page fits one A4 sheet in the chosen language.

**R6 Everything works in Arabic and English.**
Done when: one tap switches every word and the page direction, no text is left in the other language, and no entered number is lost.

## Must never do

**N1 Never change the owner's own numbers while testing a decision.**
Done when: after turning every decision on and then off, the forecast is exactly the same as before.

**N2 Never call a plan safe unless all 6 months were checked, day by day.**
Done when: every suggested plan, run again as a normal decision, has no day below the safety limit.

**N3 Never send the owner's numbers anywhere.**
Done when: the app works fully with the internet off after it has loaded, and never asks for a name, phone number or password.
