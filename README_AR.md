# LOKA Fusion — Linux Runtime Phase 1

## ما الذي تحتويه الحزمة؟
- `LinuxRuntimeManager.kt`: مدير محلي أولي لإدارة حالة بيئة Linux وتشغيل الأوامر بشكل غير متزامن، مع تجميع stdout/stderr، مهلة تنفيذ، إيقاف العملية، وحفظ مجلد العمل.
- `api.js`: نسخة مبنية على API client الحالي في الفرع، مع إضافة مسار الجسر الأصلي للطرفية. عند وجود جسر Android للملفات وعدم وجود جسر Linux، لن يرسل أوامر الطرفية إلى FastAPI غير المشغّل.
- `MainActivity_LinuxBridge_Integration.txt`: أسماء الدوال ومكان ربطها في MainActivity.
- `docs/ANDROID_NATIVE_PAYLOAD_REQUIREMENTS.txt`: متطلبات حزم PRoot الأصلية لاحقًا.

## مهم جدًا — حدود هذه المرحلة
هذه ليست بيئة Debian مكتملة بعد، ولا تحتوي PRoot أو Loader أو Debian rootfs.
مدير التشغيل سيعرض حالة `missing_proot_payload` أو `missing_debian_rootfs` حتى نضيف الملفات الأصلية الموثوقة ونكمل الربط.
لا تدّعِ أن الطرفية تعمل قبل دمج جسر MainActivity وملفات PRoot وDebian ثم نجاح البناء والاختبار على الهاتف.

## الملفات المستهدفة
1. `android/app/src/main/java/com/lokafusion/android/LinuxRuntimeManager.kt` — ملف جديد.
2. `android/app/src/main/assets/interface/js/api.js` — ملف معدل.
3. `MainActivity_LinuxBridge_Integration.txt` — مرجع فقط، لا يُرفع فوق ملف Kotlin.

## أساس التوافق
- التطبيق الحالي ARM64 فقط (`abiFilters 'arm64-v8a'`).
- تخزين النظام المستهدف: `context.filesDir/linux/`.
- لا يتم تعديل `main` أو المشروع الأصلي أو النسخ الاحتياطية.
- العمل حصريًا على `feature/file-manager-test-app`.

## خطوات المراجعة قبل الاعتماد
قارن المسارات والحالات والأحجام وSHA-256. لا توجد عمليات حذف في هذه الحزمة.
لا تعتمد قبل مراجعة قائمة الملفات.
