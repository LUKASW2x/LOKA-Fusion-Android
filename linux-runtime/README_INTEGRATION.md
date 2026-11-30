# ملاحظات الدمج في LOKA Fusion

الحزمة الحالية لا تغيّر ملفات المشروع القائمة عمدًا حتى لا تستبدل تعديلات المستخدم.

## بنية الحمولة بعد تشغيل prepare-termux.sh

```text
linux-runtime/
  payload/
    proot/
      proot
      loader/...
    debian-rootfs/
      bin/
      etc/
      usr/
      ...
```

## المطلوب قبل البناء
1. إضافة `LinuxRuntimeManager.kt` إلى الحزمة `com.lokafusion.android`.
2. في `MainActivity.onCreate`، إنشاء مدير runtime من `filesDir` ونسخ الحمولة من assets أو تثبيتها من تنزيل موثوق مع التحقق من SHA.
3. إضافة دوال JavaScript bridge منفصلة مثل `installLinux`, `linuxStatus`, `runLinuxCommand`, `stopLinuxCommand`.
4. توجيه `LokaAPI.runTerminal()` إلى الجسر المحلي على Android بدل `POST /api/terminal/run`.
5. جعل الجلسة تعمل داخل `/root` في Debian، وربط مجلد مشروع المستخدم بمسار آمن محدد داخل الضيف.
6. التعامل مع الأوامر الطويلة عبر جلسة عملية مستمرة؛ `ProcessBuilder` لكل أمر منفرد لا يوفّر جلسة shell تفاعلية كاملة.
7. اختبار `uname -m`, `cat /etc/os-release`, `pwd`, `ls`, `python3 --version` على جهاز ARM64 فعلي.

## لا تفعل
- لا تضع rootfs داخل Git إذا كان حجمه يرفع حجم المستودع بشكل كبير؛ الأفضل تنزيله عند أول تشغيل إلى `context.filesDir`.
- لا تستخدم صلاحيات root أو تطلب روت من المستخدم.
- لا تشغّل أوامر shell غير موثوقة بصلاحيات خارج مجلد البيئة.
- لا تعتبر الميزة مكتملة قبل اختبار التثبيت، التشغيل، الإيقاف، إعادة تشغيل التطبيق، وإدارة المساحة.
