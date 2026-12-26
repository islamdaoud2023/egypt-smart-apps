# ناكل ايه بكرا (`nakol-eh-bokra`) — v1 Feature Status

Built in `/home/antigravity/egypt-smart-apps/nakol-eh-bokra/v1/` and `/home/antigravity/egypt-smart-apps/nakol-eh-bokra/sw.js`.

| No. | Feature | Status | Notes |
| --- | --- | --- | --- |
| F1 | What is in your kitchen | Done | `إيه اللي عندك في المطبخ؟` with all 41 ingredient cutout photos in 5 groups + assumed staples note (`الملح والزيت والسكر والبهارات محسوبين موجودين`). |
| F2 | Unified search | Done | Searches ingredients & dishes together; normalizes أ/إ/آ→ا, ة→ه, ى→ي, strips diacritics, checks synonyms/`other_search_words`, English IDs, meal names, and 1-letter edit distance; friendly empty state. |
| F3 | Sticky group tabs | Done | Sticky tabs with scroll-spy highlight (`IntersectionObserver`) and live chosen counts per group. |
| F4 | Sticky bottom bar | Done | Chosen chips with `×` remove buttons (`≥44px`), live ready & nearly-ready counts, clear button, and `وريني الأكلات` CTA. |
| F5 | Fast and cheap meals | Done | Olive-green `أكلات سريعة ورخيصة` card opens all 17 `fast: true` dishes sorted fastest first; each card shows its **actual `recipe.serves`** (e.g. `سلطة خضرا` = `٣ أفراد`, `أومليت بالجبنة البيضا` = `فرد واحد`), fixing the brief's fault. |
| F6 | Results by main item | Done | Groups dishes by selected main item first (`بالفراخ`, `باللحمة`, `باللحمة المفرومة`, `بالكبدة`, `بالسجق`, `بالسمك`, `بالتونة`, `بالبيض` from `lookups.main_item_titles`). |
| F7 | Ready, then nearly ready | Done | Ready dishes first, then 1–2 missing; **never** suggests a nearly-ready dish missing `chicken`, `meat`, `mince`, `liver`, `sausage`, or `fish`. Controlled by `features.almost`. |
| F8 | Replacements (`swaps`) | Done | If a dish needs X and user owns `swap.with`, counts as ready and displays the replacement note (e.g., `خل بدل ليمون`). |
| F9 | Choose for me (`اختارلي`) | Done | Picks a random ready dish (or shown dish) from Results. Controlled by `features.surprise`. |
| F10 | Meal & time filters | Done | `فطار`, `غدا`, `عشا`, `أطباق جانبية`, `حلو`, and `أقل من ٣٠ دقيقة` on both Results and All Dishes. Controlled by `features.mealFilter`. |
| F11 | All 93 dishes | Done | Search + meal/time/budget filters with **friendly empty state** (`nakol-eh-bokra_empty_fridge.webp` + `امسح البحث والفلاتر` button), fixing the brief's fault. |
| F12 | Favourites | Done | Heart toggle on cards/detail + dedicated Favourites view saved in `localStorage`. Controlled by `features.favorites`. |
| F13 | Dish page | Done | Square photo (`features.photos`), time/difficulty/serves/cost + `pricesDate`, sticky ≥44px tabs (`المقادير`, `الطريقة`, `ناقصك`, `نصيحة`, `لو حصلت مشكلة`). |
| F14 | Double the amount | Done | Toggles `text2`, `time2`, doubled serves & cost, persisted per dish in `localStorage`. |
| F15 | Ingredient status | Done | Badges: `عندك`, `عندك بديل`, `مش عندك`, `لو موجود`, and `موجود في البيت` (staples), plus swap tips inline. |
| F16 | Written method | Done | Full numbered steps inside the app with step durations (including dual-time labels). |
| F17 | Buy what is missing | Done | Direct Carrefour Egypt search links for missing items (required & optional separated), WhatsApp share, and Copy list with fallback. |
| F18 | Cook with me | Done | Get Ready screen (prep notes, tools & ingredients checkmarks) then 1 large step per screen with progress bar, step-relevant amounts + full list toggle. |
| F19 | Persistent timers | Done | Wall-clock (`endTimeMs`) timers saved in `localStorage` survive reload & navigation; floating timer bar across screens; dual-option timer buttons (`opts`/`optLabels`); Web Audio chime, vibration, and Notification permission requested on first start. Controlled by `features.timers`. |
| F20 | Read aloud | Done | Arabic TTS (`speechSynthesis`) button shown **only** when an Arabic voice exists on the device and `features.readAloud` is on. |
| F21 | Screen stays on | Done | Screen Wake Lock API toggle respecting `features.keepAwake`. |
| F22 | Something went wrong | Done | Two Q&A fixes per dish on the Dish page and inside Cook Mode sheet (`حصلت مشكلة؟`). |
| F23 | Tip and safety | Done | Warm tip callout on every dish + highlighted safety box when `recipe.safety` is present (and on relevant cook steps). |
| F24 | Finish screen | Done | `بالهنا والشفا`, save favourite, share on WhatsApp, cook something else; clears resume card. |
| F25 | Continue where you stopped | Done | Resume card on Home valid for 6 hours after leaving a dish mid-cook, with dismiss `×`. |
| F26 | Leaving with a timer running | Done | Advancing step or leaving Cook Mode (button or hardware Back/`popstate`) asks confirmation and keeps timer running; pressing `خلصت` asks confirmation then stops dish timers. |
| F27 | Works offline & cloud updates | Done | Service worker `../sw.js` pre-caches shell/launcher/data/icons/key images; network-first (3.5s) for HTML/JS/CSS/JSON and cache-first for images/SVGs/fonts; visibilitychange re-check (≥60s) shows `فيه أكلات أو تعديلات جديدة` when `recipes.version` changes; supports `admin_override` keys. |
| F28 | Gender-neutral default & switch | Done (New) | Speaks in gender-neutral Egyptian Arabic by default; Preferences sheet (`أ+`) lets users switch tone (`محايد` / `للسيدات` / `للرجال`) and text size (`عادي` / `كبير`) with no extra first-run step. |
| F29 | Respectful budget filter | Done (New) | Filter chips `لحد ٣٠ جنيه`, `لحد ٦٠ جنيه`, `لحد ١٠٠ جنيه` on Results and All Dishes without stigmatizing wording. |
| F30 | APK mode support | Done (New) | Detects `?apk=1`, persists in `sessionStorage`, hides browser install hint, and guards every view/modal with `history.pushState`/`popstate`. |
