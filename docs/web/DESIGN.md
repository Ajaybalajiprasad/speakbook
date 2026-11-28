# Web design

Locked for W2. Route taken: B/C hybrid, one direction chosen from the owner's brief (no three-way pick: the owner gave the direction). Users: [persona](../product/persona.md), a milk vendor at a gate in direct sun, thumb on the phone, glancing for under 2 seconds. Mode: operate.

## Direction

Owner, 2026-11-28: "make this UI sleek and cool". Voice-assistant look on top of the sunlight rules: soft lavender-white page, white cards with soft shadows, an indigo-violet voice gradient for the mic and primary actions, a dark gradient hero card for today's numbers, red for money owed, green for settled. Reference: the voice-orb pattern (Gemini Live redesign, Android voice search arc): a glowing orb that changes per state, a turning colour halo while listening. Body text stays near-black on white; colour is never the only signal.

## Tokens (`src/app/globals.css`)

| Token | Value | Role | Contrast on white |
| --- | --- | --- | --- |
| `--ink` | #0d1217 | text | 18.8:1 |
| `--muted` | #46515c | secondary text, English line under a label | 8:1 |
| `--line` | #e1e4ee | card edges and dividers | decorative only; content never relies on it |
| `--action` | #4338ca | active nav, selected choice, links | 8.6:1 |
| `--voice` | #4f46e5 → #7c3aed → #c026d3 | mic orb, primary buttons, logo | white text on it |
| `--hero` | #1e1b4b → #5b21b6 | Home numbers card | white text on it |
| `--listen` | #db2777 | mic while listening | |
| `--owed` | #b3140f | money owed | 6.9:1 |
| `--ok` | #136a2a | balance at 0, WhatsApp, saved | 6.7:1 |
| `--surface` | #eef0f8 | tinted boxes | |
| `--page` | #f5f6fb | page behind cards | |

Contrast figures are computed from the hex values, not measured in the browser.

- Type: system font stack (`system-ui`, then Noto Sans per Indic script). Reason: the target Android phones ship Noto for all 8 scripts, it works offline and adds no download. The create-next-app Geist fonts were removed because they have no Indic glyphs. Base 18px; labels 18-20px; page titles 30px; money 24-36px, tabular digits. 
- Spacing: Tailwind's 4px scale; 16px page gutter; 12px inside groups, 20px between sections.
- Radius: 20px controls and cards, 28px hero, round mic and chips.
- Tap targets: 56px minimum (`--tap`); mic orb 84px set into the nav centre; nav 76px tall.
- Motion: mic ring pulses while listening, spinner while parsing, 80ms press scale. All off under `prefers-reduced-motion`.
- Dark mode: none. Sunlight use needs one high-contrast light theme (`color-scheme: light`).
- Icons: one inline SVG family in `components/icons.tsx` (24px grid, 2.25 stroke, round caps). No emoji, no icon library.
- Tailwind/shadcn defaults changed: no Geist; body size 18px; palette replaced by the tokens above; no shadcn installed.

## Patterns

- **Label**: `<L k="...">` shows the word in the app language only. Owner, 2026-11-28: the English line under every label read as duplication, so it was removed (English shows only when the app is English). All labels live in `src/i18n/<lang>.ts`; spoken replies and bill text are templates in the same files (`factory.ts` shares the sentence shapes for te, kn, ml, bn, mr, gu).
- **Direction words**: money out to a customer is "Gave" with an up-right arrow, money in is "Got" with a down-left arrow (`Direction` in `components/ui.tsx`). A customer balance (`BalanceTag`) is arrow + words ("owes you", "you owe") and a tick with "All clear" at zero; colour is never the only signal. Labels added after W2 live in `src/i18n/more.ts` (one table, a column per language).
- **Mic loop**: held = a panel above the dock shows the live words (`interim`) at 30px, a level ring grows with the voice when `level` is given (offline recording only), and "Too noisy, come closer" shows when `noisy`. After release: spinner with the heard text, then one reply card: "Heard: ..." small, the result 24px bold, then OK (dismiss) and Undo. Open question: the question big, tappable choices under it, mic reads "Press and answer".
- **Mic orb**: sits in the centre slot of the nav (Home and Ask); a pill above it names the state. States: idle (voice gradient, "Press and speak"), listening (pink-violet, turning halo and pulse ring, live words in a glass bubble above), parsing (slow halo, spinner), asking (amber, "Press and answer"). Other pages show a small orb that goes Home. Press and hold; Space/Enter also hold for keyboards.
- **Conversation**: what was heard is the user's bubble on the right; the reply is a card on the left with a small orb avatar; three bouncing dots while parsing.
- **Entry rows**: initials avatar (the number for "Door 12") on a tint picked from the name, a Gave/Got arrow badge, the word Gave/Got in the line, Cash/Credit as a tinted chip.
- **Result card**: customer and amount first, then ✓ Saved / ✗ Undo directly under the item line so they sit above the dock on a phone, then extras, date and balance.
- **Money**: ₹ digits with Indian grouping. Balance is green at 0 or for an advance, red when owed.
- **Nav**: Home, Customers, [mic], Ask, Settings; the active item's icon sits in a tinted pill, not colour alone.
- **Customers columns**: top 4 `extra` keys (plus quantity for unit trades) from `topFields`, latest value per customer. On a phone each row shows name and balance, then the four fields as a 2x2 grid; from 768px they are real columns with a header row.
- `?type=1` shows a typed-transcript box on Home and Ask for testing without a mic.

## Open questions

- The Indic-script fonts depend on the phone; a desktop without Noto shows boxes for Telugu and Kannada (checked on this Linux machine). Bundling Noto subsets would fix it at about 100 KB per script.
- Dark mode and larger-text settings were not designed.
