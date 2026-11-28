# Web design

Locked for W2. Route taken: B/C hybrid, one direction chosen from the owner's brief (no three-way pick: the owner gave the direction). Users: [persona](../product/persona.md), a milk vendor at a gate in direct sun, thumb on the phone, glancing for under 2 seconds. Mode: operate.

## Direction

Plain and task-first. White page, near-black ink, one blue for actions, red for money owed, green for settled. No cream background, no serif headings, no pills or badges. One control per job; nothing that looks tappable is dead; a count that looks like a filter filters (Customers "All 5 / Owes 4", Home pending credit opens Customers filtered to owing).

## Tokens (`src/app/globals.css`)

| Token | Value | Role | Contrast on white |
| --- | --- | --- | --- |
| `--ink` | #0d1217 | text | 18.8:1 |
| `--muted` | #46515c | secondary text, English line under a label | 8:1 |
| `--line` | #bcc6d0 | card edges | 1.7:1, decorative only; content never relies on it |
| `--action` | #0a4cc4 | primary buttons, mic, active nav | 7.4:1 |
| `--listen` | #c4161c | mic while listening | 6.0:1 |
| `--owed` | #b3140f | money owed | 6.9:1 |
| `--ok` | #136a2a | balance at 0, WhatsApp, saved | 6.7:1 |
| `--surface` | #eef2f6 | stat tiles, active nav | |

Contrast figures are computed from the hex values, not measured in the browser.

- Type: system font stack (`system-ui`, then Noto Sans per Indic script). Reason: the target Android phones ship Noto for all 8 scripts, it works offline and adds no download. The create-next-app Geist fonts were removed because they have no Indic glyphs. Base 18px; labels 18-20px; page titles 30px; money 24-36px, tabular digits. English line under a label is 15px (13px in compact controls).
- Spacing: Tailwind's 4px scale; 16px page gutter; 12px inside groups, 20px between sections.
- Radius: 16px controls, 20px cards, round mic.
- Tap targets: 56px minimum (`--tap`); mic 136px; nav 76px tall.
- Motion: mic ring pulses while listening, spinner while parsing, 80ms press scale. All off under `prefers-reduced-motion`.
- Dark mode: none. Sunlight use needs one high-contrast light theme (`color-scheme: light`).
- Icons: one inline SVG family in `components/icons.tsx` (24px grid, 2.25 stroke, round caps). No emoji, no icon library.
- Tailwind/shadcn defaults changed: no Geist; body size 18px; palette replaced by the tokens above; no shadcn installed.

## Patterns

- **Bilingual label**: `<L k="...">` shows the app-language word, with the English word below in muted text (omitted when the app is English). All labels live in `src/i18n/<lang>.ts`; spoken replies and bill text are templates in the same files (`factory.ts` shares the sentence shapes for te, kn, ml, bn, mr, gu).
- **Direction words**: money out to a customer is "Gave" with an up-right arrow, money in is "Got" with a down-left arrow (`Direction` in `components/ui.tsx`). A customer balance (`BalanceTag`) is arrow + words ("owes you", "you owe") and a tick with "All clear" at zero; colour is never the only signal. Labels added after W2 live in `src/i18n/more.ts` (one table, a column per language).
- **Mic loop**: held = a panel above the dock shows the live words (`interim`) at 30px, a level ring grows with the voice when `level` is given (offline recording only), and "Too noisy, come closer" shows when `noisy`. After release: spinner with the heard text, then one reply card: "Heard: ..." small, the result 24px bold, then OK (dismiss) and Undo. Open question: the question big, tappable choices under it, mic reads "Press and answer".
- **Mic dock**: fixed above the bottom nav so the thumb reaches it. States: idle (blue, "Press and speak"), listening (red, pulsing ring, "Listening…"), parsing (grey, spinner), asking (brown, "Press and answer", the question shown above). Press and hold; Space/Enter also hold for keyboards.
- **Result card**: customer and amount first, then ✓ Saved / ✗ Undo directly under the item line so they sit above the dock on a phone, then extras, date and balance.
- **Money**: ₹ digits with Indian grouping. Balance is green at 0 or for an advance, red when owed.
- **Nav**: Home, Customers, Ask, Settings; active item has a top bar and tinted background, not colour alone.
- **Customers columns**: top 4 `extra` keys (plus quantity for unit trades) from `topFields`, latest value per customer. On a phone each row shows name and balance, then the four fields as a 2x2 grid; from 768px they are real columns with a header row.
- `?type=1` shows a typed-transcript box on Home and Ask for testing without a mic.

## Open questions

- The Indic-script fonts depend on the phone; a desktop without Noto shows boxes for Telugu and Kannada (checked on this Linux machine). Bundling Noto subsets would fix it at about 100 KB per script.
- Dark mode and larger-text settings were not designed.
