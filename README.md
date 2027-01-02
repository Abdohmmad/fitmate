<div align="center" dir="rtl">

<a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/banner.webp" width="100%" alt="FitMate: شاشات الرئيسية والمدرب والأكل"></a>

<br><br>

<table>
<tr>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/card-v2.webp" width="240" alt="افتح النسخة 2"></a><br><br><a href="https://abdohmmad.github.io/fitmate/v2/"><img src="v2/docs/readme/open-v2.png" width="210" alt="افتح النسخة 2"></a></td>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/app/"><img src="v2/docs/readme/card-v1.webp" width="240" alt="افتح النسخة 1"></a><br><br><a href="https://abdohmmad.github.io/fitmate/app/"><img src="v2/docs/readme/open-v1.png" width="210" alt="افتح النسخة 1"></a></td>
<td align="center" valign="top" width="33%"><a href="https://abdohmmad.github.io/fitmate/"><img src="v2/docs/readme/card-camera.webp" width="240" alt="افتح ديمو الكاميرا"></a><br><br><a href="https://abdohmmad.github.io/fitmate/"><img src="v2/docs/readme/open-camera.png" width="210" alt="افتح ديمو الكاميرا"></a></td>
</tr>
<tr>
<td align="center" valign="top">التطبيق الكامل: خطة وأكل ونوم ومدرب، بالعربي والإنجليزي وبأكتر من ثيم</td>
<td align="center" valign="top">أول تطبيق كامل، بالإنجليزي. دوس Skip وبعدها Try the demo without an account</td>
<td align="center" valign="top">مراجعة السكوات بالكاميرا بس، من غير باقي التطبيق</td>
</tr>
</table>

</div>

<div dir="rtl">

## جرّب النسخة 2

1. دوس **[افتح النسخة 2](https://abdohmmad.github.io/fitmate/v2/)** من الموبايل أو الكمبيوتر. مفيش تحميل ولا حساب.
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
| **الشكل** | 6 ثيمات بألوان مختلفة، وكل واحد منهم غامق وفاتح. من **حسابي ‹ الشكل والألوان** |

<div align="center">

<img src="v2/docs/readme/plan.webp" width="30%" alt="شاشة التمرين"> &nbsp;
<img src="v2/docs/readme/library.webp" width="30%" alt="مكتبة التمارين"> &nbsp;
<img src="v2/docs/readme/progress.webp" width="30%" alt="شاشة التقدم">

<br><br>

<img src="v2/docs/readme/themes.webp" width="100%" alt="الشاشة الرئيسية بالثيمات الستة، غامق فوق وفاتح تحت">

</div>

## شغّله على جهازك

النسخة الكاملة بسيرفر وحسابات وقاعدة بيانات وصفحة أدمن: [نزّل الريبو](https://github.com/Abdohmmad/fitmate/archive/refs/heads/main.zip)، وفي ويندوز دوس مرتين على `v2/start.bat`. الخطوات كلها في [دليل v2](v2/README.md).

## إيه اللي جوه الريبو

| الفولدر | فيه إيه |
|---|---|
| [`v2`](v2) | التطبيق الكامل: الواجهة والسيرفر وقاعدة البيانات والاختبارات |
| [`demo`](demo) | ديمو الكاميرا، وجواه النسخة 1 في [`demo/app`](demo/app). بيتشغلوا بـ `python serve.py` |
| [`training`](training) | تدريب الموديل واختباره |
| [`data`](data) و[`models_src`](models_src) | بيانات التدريب والخصائص |
| [`diagrams`](diagrams) | المتطلبات والرسومات وتصميم قاعدة البيانات. لو فيه ملفين بنفس الاسم، اللي فيه `v2` هو الأحدث |
| [`documentation`](documentation) | توثيق نص السنة. **لسه مخلصش** |
| [`presentation`](presentation) | العرض |

الموديل متدرب على [AttentiveSkel-3D](https://www.kaggle.com/datasets/bangaji/attentiveskel-3d-weight-training-error-dataset) (رخصة MIT).

</div>

---

**In English:** FitMate is an AI gym coach, a graduation project at EELU. [Open the app](https://abdohmmad.github.io/fitmate/v2/) (Arabic and English, no account needed), see [version 1](https://abdohmmad.github.io/fitmate/app/), or try [the squat camera demo](https://abdohmmad.github.io/fitmate/) on its own. The full app with its server is in [`v2/`](v2).
