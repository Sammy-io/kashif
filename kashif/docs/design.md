# Design

The look is a well-kept paper ledger: calm, warm, clear numbers, thin lines.

## Tokens

| Use | Value |
|---|---|
| Page background | `#FAF9F6` warm alabaster |
| Text and main buttons | `#1C1917` charcoal |
| Quieter text | `#57534E` |
| Thin lines and borders | `#E7E5E4`, 1px |
| Safe | `#15803D` emerald |
| Below the safety limit | `#B91C1C` crimson |
| Arabic font | IBM Plex Sans Arabic |
| English font | Plus Jakarta Sans |
| Numbers | Same-width digits (`tabular-nums`), 0-9 in both languages |
| Corners | 4px at most |
| Shadows | None |
| Smallest text | 16px body, 14px labels |
| Smallest tap area | 44px |

Green and red are only for safe and not safe. They never decorate, and always come with words so nobody has to rely on colour.

## Words we use

Arabic is a draft. A teammate should read it aloud to someone who runs a shop.

| Not this | English | Arabic |
|---|---|---|
| Opening balance | Cash I have now | الفلوس اللي معي هلأ |
| Minimum cash floor | Safety limit: the least I want to keep | حد الأمان: أقل مبلغ بدي يضل معي |
| Inflow / outflow | Money in / money out | فلوس داخلة / فلوس طالعة |
| Receivable | Check coming to me | شيك إلي |
| Payable | Check I wrote | شيك عليّ |
| Runway, projection | Your next 6 months | الست شهور الجاي |
| Scenario | Decision | قرار |
| Capital purchase | Buy equipment | شراء معدات |
| Gross salary | Monthly salary before deductions | الراتب الشهري قبل الاقتطاع |
| Dishonoured check | A check bounces | شيك راجع |
| Deficit | You would be short | رح ينقصك |
| Installments | Pay in 3 parts | ادفع على 3 دفعات |

## Shared top bar

Kashif name on the starting side, three screen names in the middle, language switch at the end. On a phone the screen names sit in one row under the name. No icons are needed.

---

## Screen 1: My money

**Layout, top to bottom**

1. Heading, then a bordered button: "Load Amman bakery demo".
2. Two large fields side by side (stacked on a phone): "Cash I have now" and "Safety limit". A smaller field under them: first month.
3. "My usual month": a ledger table with name, amount and when. Money in first, money out second. An "Add a line" button under each group.
4. "My checks": one list sorted by date, with who, amount, date, and "to me" or "I wrote it". An "Add a check" button.
5. Solid charcoal button: "See my next 6 months".

**States**

- **Empty:** the fields are blank with a short example under each. Both lists say "Nothing here yet. Add your rent, salaries or sales" and "No checks yet". The demo button stands out most. The button to screen 2 is off, with the reason next to it: "Enter your cash and safety limit first".
- **Loading:** reading saved numbers is almost instant. Show the page frame and empty table lines, never a spinner and never zeros. Do not add a fake delay.
- **Error:** a wrong value gets a red message under its own field that says how to fix it, such as "Enter an amount above 0", and nothing typed is lost. If the browser cannot save, a line at the top says "Your numbers will disappear when you close this page", and the app keeps working. If saved numbers cannot be read, offer "Start again" or "Load the demo".
- **Full:** everything is filled in and can be edited in place. If the owner's own numbers are there, loading the demo first asks "Replace your numbers with the demo?"

---

## Screen 2: Try a decision

This is the main screen and the one in the pitch.

**Layout, top to bottom**

1. **The answer**, in one large sentence. Safe: "You stay above your safety limit. Your lowest day is 15 January, with 5,400 JOD." Not safe: "Careful. On 15 January you would have 900 JOD, 1,100 below your safety limit."
2. **The line.** Six months of daily cash. Charcoal line, dotted red safety limit with its amount written on it. The parts of the line below the limit are crimson, and the lowest day has a dot with its date and amount. When a decision is on, the original line stays behind it, thin and grey.
3. **Six month boxes** under the line: month name, lowest amount, and "safe" or "below limit". Months below the limit have a red border and red words.
4. **Decisions:** three rows, each with a switch. Turning one on opens its fields under it. Buy: what, price, month. Hire: salary, first salary month, and a line "Real cost to you: about 400 JOD a month, with 14.25% Social Security" where the rate can be edited. Check bounces: choose a check from the list.
5. **Safer plan card.** Appears only when "buy" is on and a day is below the limit. Shows up to two plans: "Wait until March" and "Pay 1,500 JOD a month for 3 months". Each shows its lowest day and has a "Compare" button.

On a laptop, decisions sit beside the line. On a phone, the answer comes first, then the line, then decisions.

**Arabic direction:** time runs from right to left, and the month boxes run the same way as the line.

**States**

- **Empty:** no numbers yet. "Add your money first, or load the demo", with both buttons. No empty chart.
- **Loading:** the frame of the chart and six blank month boxes. No fake numbers.
- **Error:** a decision with a missing or wrong value keeps the last correct line, shows the message under that field, and is not counted. If the forecast fails, show "We could not work this out. Your numbers are safe" and a button back to screen 1.
- **Full, safe:** the green sentence, no safer plan card.
- **Full, not safe:** the red sentence, red months, and the safer plan card.
- **Full, no safe plan found:** the card says "Waiting or paying in 3 parts is not enough in the next 6 months." If the business is already below the limit without the purchase, it says that instead.

---

## Screen 3: Compare

**Layout, top to bottom**

1. Heading: "Your decision and a safer plan".
2. Two columns with the same rows: what you do, lowest day, lowest amount, days below the limit, cash at the end of month 6. On a phone the two columns stay side by side with short labels.
3. One small chart with both lines and the safety limit, each line labelled by name.
4. One plain sentence, such as "Waiting until March keeps you above your limit every day."
5. A "Print or save as PDF" button.

**Printed page:** one A4 sheet. Kashif name, date, the comparison, the chart, the money picture it was based on, and this line: "This is an estimate based on numbers entered by the owner. It is not a guarantee or an approval for a loan." No buttons or menu.

**States**

- **Empty:** no purchase is on. "Turn on a purchase in Try a decision, then compare it here", with a button.
- **Loading:** two blank columns with their row labels.
- **Error:** the plans could not be worked out. Same words as screen 2, with a button back to it. If printing does not open, say "Use your browser menu to print this page".
- **Full:** both columns filled in. If the purchase is already safe, or no safer plan was found, the second column becomes "Not buying" and the sentence says why.
