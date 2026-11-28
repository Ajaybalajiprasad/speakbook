# Web design

Locked for W2. Route taken: B/C hybrid, one direction chosen from the owner's brief (no three-way pick: the owner gave the direction). Users: [persona](../product/persona.md), a milk vendor at a gate in direct sun, thumb on the phone, glancing for under 2 seconds. Mode: operate.

## Direction

Owner, 2026-11-28, from a mockup and an illustration set: warm off-white page, deep indigo voice colour, lavender and peach tiles, flat illustrated vendors. Home order: wordmark (same as onboarding) + language pill; shop name, greeting ("Hello, <owner>!" when set) and subtitle on the left with the trade illustration in its own column on the right (one left edge, no overlap); 20px page padding; Today's sales (lavender, bar icon) and Pending credit (peach, coins); the big mic with halo rings and voice bars, its words under it, then one example sentence for the trade (`ex_<art>` rows in `more.ts`, picked by `artFor`); a 2×2 grid of shortcuts with icons cut from the owner's Screen 05 (`public/art/home/`): Entries (lavender), Customers (peach), Bills (green), Ask (lavender); Undo stays on the result card and the spoken "undo"; recent entries with "see all". Nav is a floating rounded bar: Home, Customers, Entries, Settings. `/entry` (owner's Screen 06, opened from the Entries page): title, vendor art, the big mic, one example sentence in a lavender box, and Sale / Payment / Credit tiles that only change and speak the example. Inner pages share `PageHeader` (small back link, 1.75rem title, optional subtitle and one pill action). Settings is grouped rows (language rows open the eight choices, beeps is a switch, shops list with ✓). Customer actions (Bill, Call, Remind, Add phone) are `.act` lavender tiles. Lists (recent entries, customers, history, bills, answers) are one bordered card with divided rows: avatar, name, one truncated detail line, amount with a small state pill; after a save, `SavedCard` (owner's Screen 07) shows the heard sentence in a lavender box, the spoken reply with ✓, rows for kind + item + quantity, amount (cash/credit), fields and balance, then OK (solid), Edit (shows how to say the fix) and Remove (undo); while a follow-up question is open it shows the rows only. The entry is saved first, as the brief's flow says; buttons and cards carry no shadows, and focus is a 3px violet ring. Art lives in `public/art/*.webp`, cropped from the owner's images; `TradeArt` picks one by keywords in the vendor's trade (picture only). The mic label, shortcuts and section title keep a small English line, as in the mockup; other labels are single-language.

**No gradients** (owner, 2026-11-28): plain pastel fills for surfaces and one solid violet (`--voice` #5444c8) for the mic and primary buttons; no gradients, blur glows or frosted glass, in CSS or Tailwind classes.

**First open** (App Router pages under `/onboarding`, components in `Onboarding.tsx`): `/onboarding` Intro → `/onboarding/language` → `/onboarding/[lang]/voice` voice check (hold the mic, "Got it" or "Try once more", Skip always shown) → `/onboarding/[lang]/business` trade cards → `/onboarding/[lang]/setup` shop name (voice or typing) and optional owner name. `AppProvider` sends any page to `/onboarding` until a language is saved, and `/onboarding` to Home after. At setup, every trade creates a new, empty business; a small "Try with sample data" link opens the seeded demo shop for that trade (or the default demo) instead. Demo data comes from the owner's brief. The language is saved last, which ends onboarding. Trade cards live in `components/trades.ts` so the server route pages can read them.

**Motion** (owner, 2026-11-28): animations use anime.js (`animejs`, MIT) through `src/motion/anim.tsx`: `useEnter` (screen children rise in), `usePop` (spring pop), `useMicMotion` (idle: lavender ring pulses out; held: mic springs up, pink ring breathes), `useWave` (voice bars sway idle, bounce while held). CSS keeps only colour transitions, the spinner and the typing dots. Reduced-motion users get no animation.

## Tokens (`src/app/globals.css`)

| Token | Value | Role | Contrast on white |
| --- | --- | --- | --- |
| `--ink` | #0d1217 | text | 18.8:1 |
| `--muted` | #46515c | secondary text, English line under a label | 8:1 |
| `--line` | #e1e4ee | card edges and dividers | decorative only; content never relies on it |
| `--action` | #4338ca | active nav, selected choice, links | 8.6:1 |
| `--voice` | #5444c8 (solid) | mic orb, primary buttons, logo | white text on it, 6.9:1 |
| `--hero` | #eeebfb (pastel) | `.hero` card (unused) | ink text on it |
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
- **Mic orb**: sits in the centre slot of the nav (Home and Ask); a pill above it names the state. States: idle (solid violet, "Press and speak"), listening (solid pink, flat pastel halo and pulse ring, live words in a white bubble above), parsing (slow halo, spinner), asking (amber, "Press and answer"). Other pages show a small orb that goes Home. Press and hold; Space/Enter also hold for keyboards.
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
