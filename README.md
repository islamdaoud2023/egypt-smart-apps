# البس ايه · عايز اسافر · ناكل ايه بكرا

ثلاثة تطبيقات مصرية بسيطة وسريعة، بالعامية المصرية الودودة ومن غير تعقيد ولا تسجيل دخول، ومبنية بالكامل بحيث تتحدّث من السحابة من غير ما المستخدم يعيد تثبيت التطبيق.

## الروابط المباشرة

| التطبيق | الوصف | رابط الويب | تحميل الأندرويد (APK) |
| --- | --- | --- | --- |
| **البس ايه** | صوّر هدومك مرة واحدة، وكل يوم يقترحلك أنسب طقم حسب المكان والجو مع الإكسسوارات | [افتح البس ايه](https://islamdaoud2023.github.io/egypt-smart-apps/albes-eh/) | [`albes-eh.apk`](https://islamdaoud2023.github.io/egypt-smart-apps/downloads/albes-eh.apk) |
| **عايز اسافر** | دليل سفر للمصريين: ١٦ دولة، خطوات الفيزا الرسمية، أسعار الطيران والفنادق، و١١ ورقة من مصر | [افتح عايز اسافر](https://islamdaoud2023.github.io/egypt-smart-apps/ayez-asafer/) | [`ayez-asafer.apk`](https://islamdaoud2023.github.io/egypt-smart-apps/downloads/ayez-asafer.apk) |
| **ناكل ايه بكرا** | علّم على اللي عندك في المطبخ (٤١ مكون)، واطبخ من ٩٣ أكلة بيتي خطوة بخطوة بمؤقّت جوه الشاشة | [افتح ناكل ايه بكرا](https://islamdaoud2023.github.io/egypt-smart-apps/nakol-eh-bokra/) | [`nakol-eh-bokra.apk`](https://islamdaoud2023.github.io/egypt-smart-apps/downloads/nakol-eh-bokra.apk) |

- **الصفحة الرئيسية (Hub):** [islamdaoud2023.github.io/egypt-smart-apps](https://islamdaoud2023.github.io/egypt-smart-apps/)
- **لوحة الإدارة السحابية:** [islamdaoud2023.github.io/egypt-smart-apps/admin](https://islamdaoud2023.github.io/egypt-smart-apps/admin/)

## التحديث السحابي بدون إعادة تثبيت

كل تطبيق ليه:
- `index.html` ثابت (المشغّل): يقرأ `versions.json` من السحابة ويوجه للمجلد النشط (`v1/`, `v2/`...) بحيث تقدر تنزل نسخة جديدة أو ترجع لنسخة قديمة فورًا من غير حذف القديم.
- `data/app-settings.json`: مفاتيح تشغيل وإيقاف لكل ميزة + رسائل التنبيه، وتقدر تعدّلها من لوحة `/admin/` مباشرة.
- ملفات المحتوى داخل `data/`: `countries.json` و`egypt-papers.json` و`recipes.json` و`ingredients.json` و`sample-wardrobes.json` وغيرها.
- Service Worker (`sw.js`) يخلي التطبيقات تفتح أوفلاين بعد أول زيارة، ويحدّث البيانات تلقائي أول ما النت يرجع.

## إعادة بناء تطبيقات الأندرويد (APK)

```bash
bash android-source/build_apks.sh
```

الأيقونات المستخدمة مأخوذة من الشعارات المعتمدة لكل تطبيق (`icons/icon-512.png` و`icons/logo-full.png`).

## النسخة الأولى القديمة

المجلدات `dolabi/` و`safarty/` و`matbakhy/` و`assets/` و`data/` محفوظة كما هي للرجوع إليها في أي وقت.
