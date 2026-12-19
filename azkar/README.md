# سَكِينَة | الأذكار وورد القرآن

[افتح الموقع](https://amr-elzoghby.github.io/azkar/)

اختَر الصباح أو المساء واضغط «قرأتُ» بعد كل تكرار. تضم القائمة ٢٣ ذكرًا في الصباح و٢٢ في المساء. تظهر المراجع داخل صفحات القراءة. يتوفر عدّادان اختياريان للتهليل والاستغفار بعد ورد الصباح. يُحفظ التقدّم محليًا ويُزامن عبر الإنترنت. يبدأ عدّ الصباح مع الفجر وينتهي مع العصر، ويبدأ عدّ المساء مع العصر وينتهي مع الفجر التالي. تظل الأذكار الأخرى متاحة للتصفّح. تُسجّل أذكار المساء بعد منتصف الليل في يوم بدايتها. تُحسب المواقيت محليًا للرفيقين حسب مدينة الجيزة بالطريقة المصرية باستخدام Adhan JS 4.4.6، ويُرفق ترخيص MIT في vendor/adhan-LICENSE.txt. يتجدّد ورد القرآن لكلا الرفيقين مع فجر الجيزة. تبقى الصفحات وهدف اليوم وحالة الرفيق محفوظة بعد منتصف الليل حتى الفجر.

ابدأ «ورد القرآن» بخمس صفحات يوميًا. من «تعديل الهدف» اختر العدد وحدّد «اليوم فقط» أو «كل يوم». إذا قرأت خمس صفحات ورفعت هدفك إلى ثمانٍ، يظل ما قرأته محفوظًا وتتبقى ثلاث صفحات. يمكنك اختيار صفحة البداية قبل تسجيل أول صفحة. بعد كل صفحة اضغط «قرأت الصفحة» وسيُحفظ موضعك لليوم التالي. تسجيل الصفحات وتغيير العدد يحتاجان إلى اتصال بالإنترنت. يعرض تبويب القرآن في الإحصائيات ما قرأته وهدف كل يوم، ويرى رفيقك حالة الورد دون عدد الصفحات المقروءة أو موضع القراءة. بعد الربط، أي تعديل في الهدف من أحدكما يسري على كليكما. «اليوم فقط» يُبقي هدف كل منكما المعتاد للغد، و«كل يوم» يغيّر الهدف اليومي لكليكما بدءًا من اليوم. تظلّ القراءة والتراجع والإعادة منفصلة لكل شخص. يتوقف اشتراك التعديلات الجديدة عند إيقاف المتابعة. [مصادر المصحف والخطوط](quran/source.txt)

من فجر الجمعة حتى فجر السبت بتوقيت الجيزة، يحلّ ورد سورة الكهف محلّ هدف الصفحات لكلا الرفيقين. يبدأ من الآية الأولى وينتهي عند الآية ١١٠. تظهر القراءة في سجلّ القرآن باسم السورة. يمكنك استكمالها من آخر صفحة خلال الجمعة، أو التراجع أو البدء من جديد. مع فجر السبت يعود هدفك المعتاد وتستأنف ختمتك من موضعها المحفوظ.

من «دعوة رفيق» أرسل رابط الدعوة لشخص واحد. يعمل الرابط مرة واحدة خلال ٢٤ ساعة. تظهر لكل منكما حالة ورد الآخر بناءً على ضغطات العدّاد. رابط استعادة الحساب الموجود داخل «حسابي» خاص بك وحدك.

من «الإحصائيات» اختَر آخر ٧ أيام أو ٣٠ يومًا. يعرض الجدول حالة الوردين لكل منكما بدءًا من الربط. تشير الشرطة إلى غياب البيانات. يمكنك التراجع عن ضغطة أو الرجوع للذكر السابق أو إعادة ورد اليوم من البداية. تحتاج هذه التصحيحات إلى اتصال بالإنترنت لتحديث السجل على أجهزتك.

اعتمد ترتيب الأذكار على [باب أذكار الصباح والمساء من حصن المسلم](https://binwahaf.com/ar/audio-book-series/897/). احتفظنا بمواضع أول ١٥ ذكرًا حتى يكمل من بدأ القراءة. تُعرض سور الإخلاص والفلق والناس منفصلة.

## Development

GitHub Pages serves the static HTML, JS, CSS, and local artwork and fonts in this folder. The hosted API is separate and uses a Cloudflare Worker with D1. Its portable source and schema are included in the server directory. No database or personal access keys are bundled here.

To self-host, apply server/schema.sql to a fresh D1 database, bind it as DB, and deploy server/worker.ts as a Worker with access to the parent directory. Replace the allowed GitHub origin in that file and the hosted API URL in app.js for your own domain. Serve the static directory over HTTPS. The API also supports same-origin hosting at /api/wird.

Only token digests are persisted on the server. A single SQL statement joins two readers and consumes the invitation. Taps merge by day and session revision. A correction advances the revision for just the affected session. UI fonts are distributed under the included SIL Open Font License files. The Quran font, text and pagination use the licenses included in the quran directory.
