# سَكِينَة | أذكار الصباح والمساء

[افتح الموقع](https://amr-elzoghby.github.io/azkar/)

اختَر الصباح أو المساء واضغط «قرأتُ» بعد كل تكرار. لكل ورد ١٥ ذكرًا، مع المراجع داخل صفحات القراءة. يُحفظ التقدّم محليًا ويُزامن عبر الإنترنت. يبدأ يوم جديد بتوقيت القاهرة.

من «دعوة رفيق» أرسل رابط الدعوة لشخص واحد. يعمل الرابط مرة واحدة خلال ٢٤ ساعة. تظهر لكل منكما حالة ورد الآخر بناءً على ضغطات العدّاد. رابط استعادة الحساب الموجود داخل «حسابي» خاص بك وحدك.

## Development

GitHub Pages serves the static HTML, JS, CSS, and local artwork and fonts in this folder. The hosted API is separate and uses a Cloudflare Worker with D1. Its portable source and schema are included in the server directory. No database or personal access keys are bundled here.

To self-host, apply server/schema.sql to a fresh D1 database, bind it as DB, and deploy server/worker.ts as a Worker with access to the parent directory. Replace the allowed GitHub origin in that file and the hosted API URL in app.js for your own domain. Serve the static directory over HTTPS. The API also supports same-origin hosting at /api/wird.

Only token digests are persisted on the server. A single SQL statement joins two readers and consumes the invitation. Taps are absolute daily counts, merged monotonically. Fonts are distributed under the included SIL Open Font License files.
