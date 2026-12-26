# البس ايه (`albes-eh` v1) — Feature Checklist

| No. | Feature | Status | Notes |
| --- | --- | --- | --- |
| C1 | Opening screen (plum logo splash) | Done | Deep plum `#3B1E3A` splash with `../img/albes-eh_logo.webp` fading softly; instant under `prefers-reduced-motion: reduce`. |
| C2 | Women or men welcome choice | Done | Full-screen `albes-eh_hero_women.webp` with dark gradient scrim, logo on plum tile, one-line tagline, `"هدومك حريمي ولا رجالي؟"`, **حريمي first**, nothing preselected, gold highlight on tap. |
| C3 | Change of mind (3 ways back) | Done | While own pieces = 0: header `"رجوع"`, `"غيّري/غيّر الاختيار"` link, and phone Back (`popstate`) all return to gender choice. Also always available in Settings. |
| C4 | Feminine wording | Done | Driven by `data/interface-wording.json`, `data/feminine-words.json`, and `data/colours.json` (`feminine_ar`) inside `i18n.js`. |
| C5 | Empty wardrobe | Done | `albes-eh_empty_wardrobe.webp`, `"دولابك لسه فاضي"`, advice for 3 pieces, `"صوّري/صوّر أول قطعة"` and `"جرّبي/جرّب بهدوم جاهزة"`. |
| C6 | Sample wardrobe | Done | Loads 21 women / 16 men items from `data/sample-wardrobes.json` with product photos; 1-tap removal in Settings. |
| C7 | Add a piece by photo | Done | Camera or gallery picker, plain-background hint, corrupt/unreadable image friendly error message. |
| C8 | On-device background removal | Done | Edge-sampled flood-fill cutout on canvas (max 640px) with busy-background detection (keeps original when busy) + cutout/original toggle. |
| C9 | On-device colour reading | Done | Perceptual CIE Lab nearest-of-29 colour matcher + tap-on-photo resampling reticle + full 29-colour palette. |
| C10 | One-tap type & instant save | Done | 13 women / 10 men types (respecting `features.hijab` + hijab toggle), immediate IndexedDB save, `"اتضافت في دولابك"` with add another, finish, and undo `"ضفتيها بالغلط؟ شيليها"`. |
| C11 | Outfit of the day | Done | Title, Arabic-Indic position (`١ من ١٤`), large studio-framed photos, match meter + verdict, one-line reason, colour dots; tapping any piece opens its sheet. |
| C12 | Where are you going | Done | Four photo cards from `places.json` / `settings.occasions` with dark scrim; tap again to clear. Custom/renamed cloud occasions use a fallback photo & neutral scoring rule. |
| C13 | Weather | Done | 14 `cities.json`, Open-Meteo daily max cached once/day/city, manual `حر / معتدل / برد` selector, season fallback. Stays visible even when `features.occasions` is false; clears old city temp immediately when switching cities. |
| C14 | Accessories | Done | Up to 3 auto-matched accessories respecting place, weather, hijab/dress/belt-shoes rules. |
| C15 | Wear it (`هلبسه`) | Done | Records wear date (last 30 wears) and lowers worn pieces' score by `-0.18` for 3 days. |
| C16 | Change it & single-piece swap | Done | `"غيّريه/غيّره"` cycles next outfit; `"بدّليها/بدّلها بحاجة تانية في الطقم"` swaps a single piece from its sheet. |
| C17 | Save it (`احفظي/احفظ`) | Done | Saves/unsaves outfits into `المحفوظ` (gated by `features.saved`). |
| C18 | Ask a friend (`ابعتي/ابعت لصحابك`) | Done | Generates 1080×1350 PNG outfit card on canvas with logo on plum tile, pieces, verdict, `"إيه رأيكم في طقمي؟"`, using `navigator.share` or download fallback. |
| C19 | Week plan | Done | 7-day strip with gold dots on planned days, Day Plan sheet, and typo-free Egyptian Arabic messages when planning, replacing, or removing today's outfit. |
| C20 | New piece first | Done | Filter pill after adding a piece showing outfits that use it; `×` clears. |
| C21 | Wardrobe progress | Done | Shown when own pieces < 8: 3 tops, 2 bottoms, 1 shoes, and 2 hijabs for women (when hijab enabled). |
| C22 | Complete your wardrobe | Done | Top 3 shopping suggestions ranked by how many new good outfits (≥0.74) each adds, Jumia/Noon search links, 4-step sort-by-cheapest guide, price shown only when non-null. |
| C23 | My wardrobe (`دولابي`) | Done | Photo grid with Arabic-Indic count, sticky type filter chips, forgiving Arabic search (shown ≥6 pieces, handles hamza/taa marbuta/synonyms). |
| C24 | Page of a piece | Done | Large photo, colour dot, wear count & last worn, `"يلبس مع إيه؟"` top 3 matches, swap in outfit, edit type/colour, delete with confirm. |
| C25 | Saved outfits & wear history | Done | Saved outfits list (tap to show on Today, remove with 5s undo toast) + last 7 days wear history (gated by `features.history`). |
| C26 | Settings | Done | Text size (`عادي`/`كبير`), city, women/men, hijab toggle for women, remove samples, privacy note with version. |
| C27 | Back always works | Done | `history.pushState` / `popstate` stack closes top sheet, returns to Today, returns to gender choice when own pieces = 0; every sheet also has `×` and Escape close. |
| C28 | Works offline | Done | `../sw.js` precaches launcher, v1 shell, all `data/*.json`, `line-icons/*.svg`, key images. Network-first (3.5s timeout) for shell/JSON; cache-first for media/fonts. First-visit offline fallback screen with retry. |
| C29 | Wardrobe JSON backup & restore | Done (New) | Export and import complete wardrobe + prefs + saved + wear history + week plan as a local JSON file from Settings. |
| C30 | Trip packing list generator | Done (New) | Builds a versatile, deduplicated packing checklist from the user's wardrobe by trip days (`٢–١٤`) and occasion, with persistent checkmarks and copy button. |

## Brief small faults fixed
1. **Stale weather temp on city change**: `refreshWeatherForCity()` clears `tempC` immediately and aborts any in-flight request before fetching the new city, so an old city's temperature never appears beside a new city's name.
2. **Typo in today's planned-outfit change message**: `AlbesI18N.planClearedMessage()` and `plannedMessage()` produce natural, typo-free Egyptian Arabic (`"اتشال من خطة النهارده، اختاري طقم تاني."`, `"اتخطط للنهارده، هتلاقيه مستنيكي الصبح."`).
3. **Cloud switch coupling (`features.occasions`)**: `weatherBarHtml()` is gated solely by `features.weather`, independent of `features.occasions`.
4. **Custom/renamed cloud occasions**: `placePhoto()` falls back to `albes-eh_occasion_out.webp` and `scoreOutfitPieces()` / `pickAccessories()` fall back to neutral rules & default accessory ordering.
