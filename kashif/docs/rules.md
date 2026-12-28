# Rules

**If something is ambiguous, ask me instead of deciding it yourself.**

## How it is built

- React with Vite, in plain JavaScript. It is the least we have to explain on stage.
- Numbers live in React state and are saved in the browser with localStorage. No server and no database.
- Three parts that stay apart:
  - **Calculation:** takes the business and the decisions, returns the Result. Knows nothing about screens, language or saving.
  - **Saving:** reads and writes the browser storage. Nothing else touches it.
  - **Screens:** show things and collect input. They never do money sums.
- The chart is drawn as a simple SVG, without a chart package.

## Code

- File names in kebab-case, components in PascalCase.
- One folder per screen. No file over 300 lines.
- Comments say why, not what.
- Keep money as whole fils (1 JOD = 1,000 fils) so sums stay exact.
- Never hide an error. Show it to the owner or raise it.
- Every calculation change must still pass every row of "Correct answers" in data-model.md.

## Look

- Only the colours, fonts and sizes in design.md.
- No purple or indigo, no gradients, no shadows, no glass effect.
- No emojis anywhere in the app.
- No welcome banner, no slogans, no row of three feature cards.
- No fake numbers, reviews or logos.
- No animation except the line moving when a decision changes, under 300ms.

## Words

- Use the words in design.md. If a baker would ask "what does that mean?", change it.
- Every visible word lives in one shared list with its Arabic and English. No text typed straight into a screen.
- Money is written "4,500 JOD" in English and "4,500 دينار" in Arabic.

## Arabic

- Switching to Arabic flips the whole page direction, not only the text alignment.
- Use start and end for spacing and alignment, never left and right.
- The chart and month boxes run right to left together.
- Numbers, dates and minus signs must stay readable inside Arabic sentences. Check -1,300 by eye.
- Do not letter-space Arabic text.
- Check every screen in Arabic first, then English.

## How we work

- `main` always works. Never commit to it directly.
- One ticket, one branch, one pull request. Branch name: `feature/04-forecast-line`.
- Commit messages say what changed: `feat: show lowest day on the line`. Never "update" or "wip".
- The other builder reads and approves. Ghazi and Samira must both be able to explain any line.
- Make a tag before any change on 29 or 30 December, so we can go back in one step.
- Before writing code, say which files will change and what is unclear. Then wait for a yes.
- After writing, list every file changed and why.
- Review in a new chat, not the one that wrote the code.

## Ask first

- Installing any package
- Changing anything in docs/
- Deleting a file
- Changing how the forecast is worked out
- Adding a screen, field or button that no ticket mentions

## Never

- Push straight to `main`
- Change files outside the ticket
- Put a key or a password in the project
- Leave a TODO or commented-out code behind
- Put a real owner's name or numbers in the project without their permission
