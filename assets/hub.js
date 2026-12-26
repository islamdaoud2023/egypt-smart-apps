/* =====================================================================
   assets/hub.js — الصفحة الرئيسية لمنصة تطبيقاتي المصرية
   ===================================================================== */
(function () {
  'use strict';
  const C = window.EgyptCloud;
  const I = window.EgyptIcons;

  async function init() {
    C.applyApkMode();
    C.renderStudioBar('hub');

    let store = null;
    let source = 'cloud_cdn';
    try {
      const res = await C.loadCloudStore();
      store = res.store;
      source = res.source;
    } catch (_) {}

    const cfgs = (store && store.appConfigs) || {};
    const d = cfgs.dolabi || { titleAr: 'دولابي', subtitleAr: 'صوّر أي قطعة لبس ونختارلك أشيك طقم يليق عليها في ثواني' };
    const s = cfgs.safarty || { titleAr: 'سفرتي', subtitleAr: 'اختار الدولة وشوف الأوراق والتأشيرة والتكلفة المتوقعة من مصر بكل بساطة' };
    const m = cfgs.matbakhy || { titleAr: 'مطبخي', subtitleAr: 'اختار الحاجات اللي في تلاجتك وهنعملك أكلة بيتي سهلة خطوة بخطوة' };
    const syncInfo = C.renderSyncPillLabel(source);
    const p = C.BASE_PREFIX;

    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="hub-intro">
        <div style="display:flex;justify-content:center;margin-bottom:14px;">
          <span class="sync-status" style="cursor:default;">
            <span class="sync-dot ${syncInfo.offline ? 'offline' : ''}"></span>
            <span>تطبيقات مصرية بسيطة • محدّثة سحابيًا</span>
          </span>
        </div>
        <h1>ثلاثة تطبيقات مصرية سهلة لكل بيت</h1>
        <p>مصممة بلغة مصرية بسيطة وودودة ومن غير أي تعقيد، وتقدر تعدّل مميزاتها ومحتواها من السحابة مباشرة من غير ما أي مستخدم ينزّل تحديث جديد.</p>
      </div>

      <section class="hub-grid">
        <article class="hub-app-card">
          <div class="hub-app-img"><img src="${p}/assets/images/dolabi-hero.png" alt="تطبيق دولابي لتنسيق الملابس"></div>
          <div class="hub-app-content">
            <span class="hub-app-tag" style="background:#F7EAE1;color:#9A4E2A;">تنسيق الملابس بالصور</span>
            <h2>${C.escapeHtml(d.titleAr)}</h2>
            <p class="text-muted text-sm">${C.escapeHtml(d.subtitleAr)}</p>
            <div class="hub-app-actions">
              <a href="${p}/dolabi/" class="btn btn-primary btn-sm" style="background:#9A4E2A;">افتح التطبيق</a>
              <a href="${p}/downloads/dolabi.apk" download class="btn btn-secondary btn-sm" title="تحميل تطبيق أندرويد">${I.ui.download}<span>APK</span></a>
            </div>
          </div>
        </article>

        <article class="hub-app-card">
          <div class="hub-app-img"><img src="${p}/assets/images/safarty-hero.png" alt="تطبيق سفرتي لدليل السفر من مصر"></div>
          <div class="hub-app-content">
            <span class="hub-app-tag" style="background:#E3F1F3;color:#196A75;">السفر من مصر</span>
            <h2>${C.escapeHtml(s.titleAr)}</h2>
            <p class="text-muted text-sm">${C.escapeHtml(s.subtitleAr)}</p>
            <div class="hub-app-actions">
              <a href="${p}/safarty/" class="btn btn-primary btn-sm" style="background:#196A75;">افتح التطبيق</a>
              <a href="${p}/downloads/safarty.apk" download class="btn btn-secondary btn-sm" title="تحميل تطبيق أندرويد">${I.ui.download}<span>APK</span></a>
            </div>
          </div>
        </article>

        <article class="hub-app-card">
          <div class="hub-app-img"><img src="${p}/assets/images/matbakhy-hero.png" alt="تطبيق مطبخي للطبخ السهل"></div>
          <div class="hub-app-content">
            <span class="hub-app-tag" style="background:#FAECE5;color:#B84721;">الطبخ السهل للمبتدئين</span>
            <h2>${C.escapeHtml(m.titleAr)}</h2>
            <p class="text-muted text-sm">${C.escapeHtml(m.subtitleAr)}</p>
            <div class="hub-app-actions">
              <a href="${p}/matbakhy/" class="btn btn-primary btn-sm" style="background:#B84721;">افتح التطبيق</a>
              <a href="${p}/downloads/matbakhy.apk" download class="btn btn-secondary btn-sm" title="تحميل تطبيق أندرويد">${I.ui.download}<span>APK</span></a>
            </div>
          </div>
        </article>
      </section>

      <section class="apk-panel">
        <h2>تحميل تطبيقات الأندرويد المباشرة (APK)</h2>
        <p class="text-sm text-muted mt-1">كل تطبيق أندرويد بيتثبت مرة واحدة فقط على الموبايل، وأي تغيير أو ميزة جديدة تضيفها من لوحة التحكم بتوصله تلقائيًا من غير إعادة تثبيت.</p>
        <div class="apk-grid">
          <div class="apk-card">
            <strong>دولابي.apk</strong>
            <span class="text-sm text-muted">تطبيق الكاميرا وتنسيق الملابس</span>
            <a href="${p}/downloads/dolabi.apk" download class="btn btn-secondary btn-sm">${I.ui.download}<span>تحميل دولابي</span></a>
          </div>
          <div class="apk-card">
            <strong>سفرتي.apk</strong>
            <span class="text-sm text-muted">تطبيق دليل السفر والفيزا والميزانية</span>
            <a href="${p}/downloads/safarty.apk" download class="btn btn-secondary btn-sm">${I.ui.download}<span>تحميل سفرتي</span></a>
          </div>
          <div class="apk-card">
            <strong>مطبخي.apk</strong>
            <span class="text-sm text-muted">تطبيق الطبخ مع إبقاء الشاشة مضاءة</span>
            <a href="${p}/downloads/matbakhy.apk" download class="btn btn-secondary btn-sm">${I.ui.download}<span>تحميل مطبخي</span></a>
          </div>
        </div>
      </section>

      <section class="admin-callout">
        <div style="flex:1;min-width:240px;">
          <h2>لوحة التحكم السحابية الموحدة</h2>
          <p>شغّل أو أوقف المميزات، أضف أقسامًا جديدة، عدّل أسعار وتأشيرات السفر، وأضف وصفات جديدة مباشرة لكل هواتف المستخدمين.</p>
        </div>
        <a href="${p}/admin/" class="btn btn-primary" style="background:#FAF7F2;color:#221E1A;">افتح لوحة التحكم ←</a>
      </section>

      <footer class="subtle-footer">
        منصة تطبيقاتي المصرية • مصممة للسهولة والوضوح
      </footer>
    `;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
