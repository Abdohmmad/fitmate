<div align="center" dir="rtl">

<a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/banner.webp" width="100%" alt="FitMate: شاشات الرئيسية والمدرب والأكل"></a>

<br><br>

<a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/open-app.png" height="52" alt="افتح التطبيق"></a>
&nbsp;
<a href="https://abdohmmad.github.io/fitmate/"><img src="v2/docs/readme/version-1.png" height="52" alt="النسخة الأولى"></a>

</div>

<div dir="rtl">

## جرّبه دلوقتي

1. دوس **[افتح التطبيق](https://abdohmmad.github.io/fitmate/v2/)** من الموبايل أو الكمبيوتر. مفيش تحميل ولا حساب.
2. اكتب اسمك وجاوب على كام سؤال، والتطبيق يعمل لك خطة.
3. عشان المدرب يرد بالذكاء الاصطناعي: **حسابي ‹ ذكاء المدرب**، والزق [مفتاح Gemini مجاني](https://aistudio.google.com/apikey) مرة واحدة. من غيره المدرب بيرد بقواعد جاهزة.

بياناتك والمفتاح بيفضلوا في المتصفح بتاعك بس. أول فتحة بتنزّل حوالي 15 ميجا، وبعدها التطبيق بيفتح من غير نت كمان.

## جواه إيه

| الجزء | بيعمل إيه |
|---|---|
| **الخطة** | خطة تمرين على حسب الهدف والأيام والأدوات، ومن غير التمارين اللي بتحمّل على مفصل بيوجعك |
| **التمرين** | تسجيل المجموعات والأوزان، عدّاد راحة، أرقام قياسية، والوزن المقترح للمرة الجاية |
| **المدرب** | بيقرا تمرينك وأكلك ونومك قبل ما يرد، بالعربي أو الإنجليزي |
| **السكوات بالكاميرا** | بيعد العدات ويقولك تصلّح إيه. الفيديو مش بيخرج من جهازك |
| **الأكل** | سعرات وبروتين، وقراءة صورة الوجبة أو ملصق التغذية، ووصفات وقايمة مشتريات |
| **المكتبة** | 708 تمرين، بالعضلات والمفاصل وطريقة الأداء |

<div align="center">

<img src="v2/docs/readme/plan.webp" width="30%" alt="شاشة التمرين"> &nbsp;
<img src="v2/docs/readme/library.webp" width="30%" alt="مكتبة التمارين"> &nbsp;
<img src="v2/docs/readme/progress.webp" width="30%" alt="شاشة التقدم">

</div>

## شغّله على جهازك

النسخة الكاملة بسيرفر وحسابات وقاعدة بيانات وصفحة أدمن: [نزّل الريبو](https://github.com/Abdohmmad/fitmate/archive/refs/heads/main.zip)، وفي ويندوز دوس مرتين على `v2/start.bat`. الخطوات كلها في [دليل v2](v2/README.md).

## إيه اللي جوه الريبو

| الفولدر | فيه إيه |
|---|---|
| [`v2`](v2) | التطبيق الكامل: الواجهة والسيرفر وقاعدة البيانات والاختبارات |
| [`demo`](demo) | النسخة الأولى: مراجعة السكوات في المتصفح. تتشغل بـ `python serve.py` |
| [`training`](training) | تدريب الموديل واختباره |
| [`data`](data) و[`models_src`](models_src) | بيانات التدريب والخصائص |
| [`diagrams`](diagrams) | المتطلبات والرسومات وتصميم قاعدة البيانات. لو فيه ملفين بنفس الاسم، اللي فيه `v2` هو الأحدث |
| [`documentation`](documentation) | توثيق نص السنة. **لسه مخلصش** |
| [`presentation`](presentation) | العرض |

الموديل متدرب على [AttentiveSkel-3D](https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset) (رخصة MIT).

</div>

---

**In English:** FitMate is an AI gym coach, a graduation project at EELU. [Open the app](https://abdohmmad.github.io/fitmate/v2/) (Arabic and English, no account needed), or see [version 1](https://abdohmmad.github.io/fitmate/), the squat form check. The full app with its server is in [`v2/`](v2).
