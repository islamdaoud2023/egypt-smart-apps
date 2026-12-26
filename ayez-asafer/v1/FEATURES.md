# عايز اسافر — v1 Feature Checklist

Status of every feature from the developer brief (`T1`–`T24`) plus new additions (`T25`–`T26`).

| No. | Feature | Status | Notes |
| --- | --- | --- | --- |
| T1 | Compact header | Done | Plane-window hero (`ayez-asafer_hero.webp`) capped at `152px` tall on mobile (`≤ 175px`), dark navy scrim, logo, `"رايح فين؟"`, wording switch, and `"أ+"` toggle. First two rows of country cards appear above the fold on 390×844. |
| T2 | Search | Done | Forgiving Arabic/English/city search using `lookups.country_search_words` and hotel cities, clear `×` button (`≥44px`), live count (`"٣ من ١٦"`), and empty state with `ayez-asafer_empty_search.webp` + `"شوف كل البلاد"`. |
| T3 | Filters | Done | Five filter chips: `كل البلاد`, `من غير فيزا`, `فيزا أونلاين`, `حسب فيزتك`, `من السفارة` (includes embassy + sponsor so all 16 countries are reachable). Independent cloud switch `features.filters`. |
| T4 | Country cards | Done | Editorial portrait photo cards (`2` cols phone, `3` tablet, `4` desktop), dark bottom gradient scrim, country name in `Amiri`, entry type label, optional checklist progress tag, zero emoji flags. |
| T5 | Continue your trip | Done | `"كمّل تجهيز ورق <البلد>"` card appears on Home when a checklist is half-finished (`checked > 0 && checked < total`), opening straight to the Papers section. |
| T6 | Bigger text | Done | `"أ+"` button in Home header (`≥44px`), persisted in `localStorage`, controlled by `features.big_text`. |
| T7 | Sticky section tabs | Done | Tabs (`الملخص`, `الخطوات`, `الفيزا`, `الطيارة`, `الفندق`, `الورق`, `من مصر`), each `48px` tall (`≥44px`, fixing brief fault #2). Highlights current section via `IntersectionObserver`; tapping opens and scrolls to the section. |
| T8 | Summary | Done | Country headline, up to 4 quick tiles (visa & cost, processing time, cheapest flight from `airlines`, cheapest hotel per night converted to EGP), `"ابدأ من هنا"`, and review date. |
| T9 | Closed cards | Done | All detail accordion sections start closed (`aria-expanded="false"`) so the country page stays short and calm on open. |
| T10 | Which case are you | Done | `"إنت أنهي واحد فيهم؟"` / neutral / feminine selector for multi-path countries (Saudi, UAE, Qatar, Kuwait, Oman, Turkey, Georgia), persisted per country. |
| T11 | Steps in order | Done | Numbered steps with `أونلاين` / `بنفسك` / `في المطار` label and official button (or internal `app:tickets`, `app:hotel`, `app:visa`, `app:egypt` navigation). |
| T12 | Visa types with prices | Done | Every visa card shows who qualifies, stay, **entries (`عدد مرات الدخول`) even in multi-visa groups like Turkey (fixing brief fault #1)**, fee (or `"لسه بنتأكد منها"`), processing time, and official apply button. |
| T13 | After you open the link | Done | `"هتعمل إيه بعد ما تفتح اللينك"` numbered walkthrough plus `visa.more` extra links and walkthroughs where present (e.g. US, Russia, Turkey). |
| T14 | Flights | Done | Departure airport filter showing only airports in `appSettings.departures` that fly to the country (remembered choice) + `"كل المطارات"`. Sorted cheapest first, 3 shown then `"شوف باقي الشركات"`, direct/stop badges (`via_ar` guarded), EGP conversion for foreign currencies present in `lookups.exchange_rates_to_egp.rates` (never fabricates missing rates like `CAD`), and `≥44px` booking buttons. |
| T15 | Compare flights | Done | Pre-filled Google Flights search link using selected origin airport (or `CAI` for all airports) and `country.airport`. |
| T16 | Hotels | Done | `hotel_note` warning callout (e.g. Russia card/payment warning), city switcher when >1 city exists, budget/mid/upscale EGP nightly ranges with source & check date, `country.hotel_links` when present (Russia → ZenHotels & Trip.com) else Booking / Airbnb / Google Hotels. |
| T17 | Paper list | Done | Interactive persisted checklist per country with progress bar and counter, official links where available, and passport validity note. |
| T18 | Papers from Egypt | Done | Filtered from `egypt-papers.json` (`applies` includes `"all"` or `country.id`). Unconfirmed items and missing fees explicitly labeled `"لسه بنتأكد"` / `"لسه بنتأكد منها"`. |
| T19 | Security approvals | Done | Dedicated `"موافقات لازم تاخدها"` block inside Papers for countries with `approvals` (e.g. Georgia DuVerify, Russia tourist invitation). |
| T20 | Good to know | Done | Collapsible `"مهم تعرفه"` section listing country notes. |
| T21 | Send to WhatsApp | Done | Header and footer WhatsApp share buttons building a clean Arabic summary (visa, cheapest flight, hotel from, checklist progress, review date). |
| T22 | Sources and dates | Done | Collapsible official sources list with external links and review date on every country page. |
| T23 | Honest gaps | Done | Null/unconfirmed fields never throw and never guess; they display `"لسه بنتأكد منها"` or `"السعر بيظهر على موقع الشركة"`. |
| T24 | Works offline | Done | Service Worker (`../sw.js`, cache `ayez-asafer-v1-20261226`) precaches launcher, v1 shell, data JSONs, line icons, and key images. Network-first (3.5s) for code/data, cache-first for media/fonts. First visit offline shows a clear Arabic retry screen. |
| T25 | Honest Trip Budget Calculator (New) | Done | Interactive calculator inside the Hotels section: choose nights (`١`–`٣٠`), hotel tier (`اقتصادي` / `متوسط` / `فاخر`), and toggle/edit flight price (auto-fills cheapest verified flight). Clearly shows visa note separately and disclaims unincluded expenses; never guesses unknown prices. |
| T26 | Tone / Gender wording switch (New) | Done | Neutral Egyptian Arabic by default (no extra first-run step), with a subtle toggle in the header and footer (`محايد` / `ليك` / `ليكي`) persisted in `localStorage`. |

## Brief Small Faults Fixed
1. Multi-visa groups (e.g. Turkey) always display `عدد مرات الدخول` (`entries`) on every visa card.
2. Section tabs (`48px`) and flight booking buttons (`≥44px`) and all other interactive controls meet `min-height: 44px; min-width: 44px`.
3. All fade/slide animations and CSS transitions are strictly disabled under `prefers-reduced-motion: reduce`.
