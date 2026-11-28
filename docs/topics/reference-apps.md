# Reference: Indian vendor apps and PWA install (researched 2026-11-28)

Inspiration only; no store screenshots could be loaded, so layout claims are unverified.

# Reference apps for SpeakBook (inspiration only)

Method limit: Play Store URLs returned 404 and one App Store page 429. I never saw a real screenshot. Everything below comes from text on vendor sites, search snippets and web.dev. Screenshot-level layout claims are UNVERIFIED.

## 1. Per app

**OkCredit** ([site](https://okcredit.in/)). Fetched text includes screenshot captions.
Borrow:
- Customer detail: header "Balance Due Rs 584" turning into "Hisaab clear" with a tick at zero. A vendor reads "done" without reading numbers.
- Customer detail: row of big action buttons Due Date / Call / Remind / More. Our Bills and Customer detail can use the same four-button row.
- Bills/Customer detail: WhatsApp reminder shows a "Bhej diya" sent state with a double tick. Gives clear feedback that a bill went out.
- Customer detail: entries marked Given (up arrow) and Received (down arrow), so arrows carry meaning beyond text.
- Reminder text carries the shop name as signature; use the vendor name on our WhatsApp bill.
Avoid: premium upsell, GST billing and loans on the same screens ([listing text](https://okcredit.in/llms.txt) is vendor-authored). Hold-send-3-seconds to choose WhatsApp or SMS ([help](https://okcredit.in/blog/how-to-use-okcredit-application-and-its-benefits)) is hidden; we use one visible WhatsApp button.

**Khatabook** ([features blog](https://khatabook.com/blog/khatabook-app-features)).
Borrow:
- Entry screen: two big buttons labelled "You Gave" and "You Got". Maps to our result card confirmation and any manual-fix path.
- Customer detail: pick a payment date (Next week / Next month / custom) before the reminder. Maps to a "promise date" chip on Customers.
- Settings: 11 languages including Tamil, chosen at first run.
- Customer detail: PDF report share.
Avoid: broad cash-book and accounting vocabulary; ours is only sales and credit. Colours not confirmed by the page (UNVERIFIED).

**Vyapar / myBillBook** ([Vyapar](https://vyaparapp.in/use-cases/share-invoices-instantly), [myBillBook listing](https://apps.apple.com/us/app/id1612498254)).
Borrow:
- Bills: save then one-tap share, WhatsApp as the first target.
- Home: dashboard with paid / pending / overdue counts (myBillBook, [freelancer page](https://mybillbook.in/free/invoicing-software/freelancers/)); maps to our pending credit tile and the owes filter.
- Bills: payment QR on the bill (Vyapar).
Avoid: GST, thermal-printer formats, inventory menus; too dense for a one-handed tea-stall user.

**PhonePe Business / Paytm for Business** ([PhonePe](https://apps.apple.com/in/app/id1463742453), [voice notifications](https://www.phonepe.com/press/phonepe-launches-vernacular-voice-notifications-on-its-business-app/), [Paytm](https://apps.apple.com/in/app/id1351301966)).
Borrow:
- Home: spoken confirmation of each payment in the local language (Soundbox idea). Read back every entry in Tamil.
- Home: History list as the main secondary tab; 11 languages.
- Home: today's collection first. I could not confirm either app has this view (UNVERIFIED), but it is the pattern vendors expect.
Avoid: settlements, refunds, disputes, loans.

**Google Pay for Business**: no usable source fetched; UNVERIFIED, nothing claimed.

**Voice-first ledgers** (snippets only, [search](https://www.capterra.in/software/1241537/SunoMunshi), [Kadai Book](https://play.google.com/store/apps/details?id=com.kadaibook.app), [Total Bill](https://play.google.com/store/apps/details?id=com.totalbill)):
- SunoMunshi: one spoken sentence, writes entry, updates balance, reads it back, asks which customer when names are similar. Borrow: the disambiguation question as a tappable card on Home.
- Kadai Book: Tamil and English ledger with voice search (listing, unseen). Competitor to check.
- MicroSave [case study](https://www.microsave.net/2019/07/12/munshig-digital-assistant-for-grocery-stores/): accent and regional item names are the main failure. Avoid promising accuracy; show the heard text.

## 2. Conventions vendors know
- Words: OkCredit uses udhar (credit given), jama (payment received), hisaab (net balance), "Hisaab clear". Khatabook uses "You Gave" / "You Got". Use Tamil equivalents plus plain words.
- Colours: red = customer owes you, green = you received is the common ledger idiom, but none of the fetched pages confirms it. UNVERIFIED; check on a phone before relying on it. Never rely on colour alone; add arrows and words.
- Balance: one signed amount per customer in the list, with the customer's phone and last-activity date; detail shows running entries.
- Reminders: one tap opens WhatsApp with a prefilled message containing amount, shop name and optional UPI link or QR; sent state is shown afterwards. Khatabook and OkCredit both also offer SMS fallback.
- Entries: newest first, amount right-aligned, Given/Received arrows, date group headers.

## 3. PWA checklist (Chrome Android)
Sources: [web.dev manifest](https://web.dev/articles/add-manifest), [Lighthouse installable](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest), [richer install UI](https://web.dev/articles/web-apps/richer-install-ui), [maskable](https://web.dev/articles/maskable-icon).
- Required: `name` or `short_name`, `start_url`, `display` standalone/fullscreen/minimal-ui, icons 192x192 and 512x512, `prefer_related_applications` not true. HTTPS and a service worker are standard installability inputs but the fetched pages did not list them (UNVERIFIED here).
- Also set: `id`, `scope`, `description`, `theme_color` (address bar and splash), `background_color` (splash background; splash uses name plus the icon), `lang`, `dir`.
- Icons: 192 and 512 PNG with purpose "any"; a separate 512 PNG with purpose "maskable", opaque, key art inside a centred circle of radius 40% of width (outer 10% may be cropped). web.dev advises against "any maskable" on one file.
- `shortcuts`: e.g. "Ask" and "Customers" with url and 96x96 icon (field list from memory; sizes and per-launcher count UNVERIFIED).
- Rich install sheet: appears when the manifest has at least one screenshot for the form factor, plus `description` (recommended; truncated after about 324 characters). Screenshots: PNG or JPEG, 320-3840 px per side, long side at most 2.3x short side, same aspect ratio within a form factor, with `sizes`, `type`, `label`. Use `form_factor: "narrow"` for mobile; web.dev says Chrome shows up to 8 (the manifest article says Android shows up to 5). Use 5 to be safe. Conflict: add-manifest says Android ignores "wide"; screenshots without form_factor still show.
- Suggested screenshots: 1080x1920 (ratio 1.78) of Home, Customers, Bill.
- Sheet shows the origin; use a short domain.

## 4. Ranked UI changes for a 3-minute demo
1. Live transcript while the mic is held, then a result card with big amount, customer, item, and a spoken Tamil read-back. (SunoMunshi / PhonePe pattern.)
2. Result card with one tap Undo and a tappable "Did you mean Ravi or Ravi K?" disambiguation.
3. Home hero numbers: Today's sales and Pending credit as two huge tiles, each tap opens its filtered list.
4. Customers: signed balance with arrow plus word ("owes you"), "Hisaab clear" tick at zero, owes filter chips with counts.
5. Customer detail: four action buttons Remind / Call / Bill / Promise date.
6. WhatsApp bill: prefilled message with shop name, amount, "Sent" double-tick state.
7. Ask: spoken answer plus a short list; first-run example question chips in Tamil.
8. Installed PWA: standalone, theme colour, maskable icon, rich install sheet with 3 screenshots, shortcuts to Ask and Customers.
9. Sunlight legibility: high contrast, 56 px+ targets, thumb-zone mic, no colour-only meaning.
10. Settings: one-tap Tamil/English toggle on Home header; demo vendor reset hidden below the fold.
