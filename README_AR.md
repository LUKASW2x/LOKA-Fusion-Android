# حزمة LOKA Fusion — بيئة Linux محلية (مرحلة المصدر)

هذه الحزمة **حزمة مصدر وتجهيز أولية** وليست دمجًا نهائيًا داخل التطبيق. الهدف هو Debian ARM64 داخل Android باستخدام PRoot، من دون خادم بعيد.

## ما بداخل الحزمة
- `linux-runtime/prepare-termux.sh`: يجهّز ملفات PRoot وDebian داخل مجلد `linux-runtime/payload/` في نسخة المشروع.
- `linux-runtime/README_INTEGRATION.md`: يوضح مسار الدمج المطلوب في Android.

## التشغيل من Termux
1. ضع مجلد `linux-runtime` في جذر نسخة المستودع على الفرع `feature/file-manager-test-app`.
2. من داخل مجلد المشروع شغّل:
   `bash linux-runtime/prepare-termux.sh`
3. انتظر تنزيل الملفات والتحقق من PRoot وفك أرشيف Debian.
4. راجع الملفات الناتجة قبل إضافتها إلى GitHub.

**مهم:** هذا الإجراء يجهز حمولة النظام فقط. لا يربطها تلقائيًا بواجهة التطبيق أو `MainActivity.kt`، ولا ينتج APK. يجب تنفيذ ربط Android Native Bridge ومحرك الطرفية ثم بناء APK واختباره قبل اعتبار الميزة جاهزة.

## المتطلبات
- Termux مع `curl`, `unzip`, `tar`, `sha256sum`, `sha512sum`.
- مساحة تخزين كافية؛ نظام Debian يحتاج مساحة كبيرة بعد فك الضغط.
- جهاز Android بمعمارية ARM64 (`arm64-v8a`).

## ملاحظات
- PRoot يحاكي شجرة ملفات Linux في مساحة المستخدم، ولا يوفّر نواة Linux مستقلة أو وحدات kernel.
- تنزيل Debian وPRoot يحتاج الإنترنت عند التجهيز الأول.
- راجع تراخيص PRoot وDebian ومصادرهما قبل توزيع APK.
