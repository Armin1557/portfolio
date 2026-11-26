# راه‌اندازی انتشار و مدیریت امن

این نسخه آمادهٔ اجراست، ولی تا تنظیم حساب‌های GitHub و Cloudflare، ورود و انتشار عمومی فعال نمی‌شود. رمز و توکن در فایل‌ها قرار ندارند.

## ۱. نمایش عمومی روی GitHub Pages

در مخزن Armin1557/portfolio مسیر Settings → Pages را باز کنید و Source را روی GitHub Actions بگذارید. سپس در Actions، گردش کار Publish portfolio را با Run workflow اجرا کنید. فایل‌های سایت داخل dist ساخته می‌شوند و لینک نهایی در خروجی Deploy نمایش داده می‌شود.

نسخهٔ GitHub Pages فقط نمایش عمومی را میزبانی می‌کند. مدیریت امن به بخش سرور Cloudflare نیاز دارد و از آدرس Cloudflare/admin.html انجام می‌شود. تغییر مسیر دامنه به GitHub، اطلاعات و نمونه‌کارها را از بین نمی‌برد.

## ۲. حفظ پروژهٔ فعلی Cloudflare و انتشار خودکار از GitHub

برای حفظ آدرس portfolio-forouzan.pages.dev حتی اگر پروژه با آپلود ZIP ساخته شده باشد:

۱. در Cloudflare یک API Token محدود به مجوز Account → Cloudflare Pages → Edit برای همان حساب بسازید.
۲. در GitHub → Settings → Secrets and variables → Actions، یک Secret به نام CLOUDFLARE_API_TOKEN با مقدار آن توکن اضافه کنید.
۳. در تب Variables همان بخش، CLOUDFLARE_ACCOUNT_ID را با شناسهٔ حساب Cloudflare تنظیم کنید.
۴. گردش کار Publish portfolio را اجرا کنید. کار cloudflare با Wrangler، فایل‌های استاتیک و Functions را در پروژهٔ موجود portfolio-forouzan منتشر می‌کند.

توکن‌ها را در چت، فایل عمومی یا JavaScript ننویسید. تنظیم رازها فقط در بخش Secrets حساب انجام می‌شود. این روش نیاز به تغییر پروژهٔ Direct Upload به Git integration ندارد. آپلود ZIP از داشبورد، Functions را راه‌اندازی نمی‌کند.

اگر پروژه از قبل به Git متصل است، می‌توانید همان اتصال را نگه دارید: شاخه main، دستور ساخت python3 scripts/build.py و پوشهٔ خروجی dist. فقط یکی از مسیرهای انتشار خودکار Cloudflare را فعال نگه دارید تا انتشار تکراری رخ ندهد.

## ۳. فعال‌کردن مدیریت رمزی و ذخیرهٔ واقعی

در Cloudflare → Workers & Pages → portfolio-forouzan → Settings → Variables and Secrets، این سه مقدار را برای Production با نوع Secret تنظیم کنید:

| نام | مقدار |
| --- | --- |
| ADMIN_PASSWORD | رمز دلخواه قوی و یکتا، حداقل ۱۶ نویسه |
| SESSION_SECRET | مقدار تصادفی مستقل، حداقل ۳۲ نویسه؛ این مقدار رمز ورود نیست |
| GITHUB_TOKEN | Fine-grained personal access token فقط برای مخزن portfolio، با Contents: Read and write |

به توکن GitHub مجوز Workflows، Administration یا همهٔ مخزن‌ها ندهید. زمان انقضای توکن را یادداشت کنید؛ بعد از انقضا آن را در Cloudflare جایگزین کنید. GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens محل ساخت آن است.

پس از تنظیم Secrets دوباره Deploy کنید. تا قبل از تنظیم، سرور با خطای 503 ورود را رد می‌کند؛ هیچ رمز پیش‌فرض یا در پشتی وجود ندارد. رمز و Session Secret هیچ‌گاه به مرورگر فرستاده نمی‌شوند.

متغیرهای اختیاری GITHUB_REPOSITORY و GITHUB_BRANCH به‌صورت پیش‌فرض Armin1557/portfolio و main هستند.

## ۴. افزودن ویدئو

۱. آدرس فعلی Cloudflare را با /admin.html باز کنید و رمز را وارد کنید.
۲. نوع «ویدئو و موشن»، عنوان‌ها و کاور را مشخص کنید. فایل MP4/WebM زیر ۲۴ مگابایت یا لینک مستقیم HTTPS ویدئو را وارد کنید.
۳. «ذخیره نمونه‌کار» پیش‌نویس را در همین مرورگر نگه می‌دارد.
۴. «انتشار روی سایت» فایل‌های تازه و content.json را در یک commit در GitHub ثبت می‌کند؛ سپس انتشار میزبان اجرا می‌شود.
۵. پیام «تغییرات در GitHub ثبت شد» با پیام «انتشار انجام شد» متفاوت است. پنل تا چهار دقیقه نسخهٔ عمومی را بررسی می‌کند. اگر تأیید نشد، Actions و استقرار Cloudflare را ببینید.

اگر سایت از دستگاه دیگری ویرایش شده باشد، انتشار برای جلوگیری از بازنویسی متوقف می‌شود. ابتدا پیش‌نویس را پشتیبان بگیرید و سپس «دریافت نسخهٔ تازه» را بزنید. پیش‌نویس‌های پنل قدیمی تا زمانی که دادهٔ مرورگر پاک نشده باشد قابل بازیابی‌اند.

رسانه‌های این سایت عمومی‌اند. امنیت مدیریت، دسترسی به عملیات انتشار را محدود می‌کند. کوکی ورود HttpOnly و Secure است، پس از ۸ ساعت منقضی می‌شود و با تغییر رمز یا Session Secret نامعتبر می‌شود. تلاش ورود در هر نمونهٔ سرور به ۵ بار در دقیقه محدود می‌شود؛ برای محدودیت سراسری قوی‌تر می‌توان بعداً Rate Limiting کلادفلر را روی مسیر ورود تنظیم کرد.

## ۵. افزودن دامنه بعد از تأیید

فعلاً هیچ دامنه‌ای رزرو یا در تنظیمات ثبت نشده است. پس از تأیید دامنه یکی از این دو مسیر را انتخاب کنید:

- **نمایش عمومی از GitHub:** در GitHub → Settings → Pages → Custom domain دامنه را اضافه و مالکیت را تأیید کنید. DNS دامنه در Cloudflare می‌تواند باقی بماند؛ رکورد سایت را DNS only بگذارید تا ترافیک به GitHub Pages برسد. برای زیردامنه CNAME به Armin1557.github.io است؛ رکوردهای دامنهٔ اصلی را مطابق مستندات روز GitHub Pages وارد کنید. پس از صدور گواهی، Enforce HTTPS را فعال کنید. مدیریت را از آدرس Cloudflare باز کنید.
- **نمایش و مدیریت از Cloudflare:** در Pages → Custom domains دامنه را اضافه کنید و مراحل DNS را انجام دهید. پنل از همان دامنه با /admin.html باز می‌شود؛ نیاز به تغییر کد ندارد و بعد از تغییر دامنه باید دوباره وارد شوید.

تغییر دامنه یا میزبان به‌تنهایی بازشدن بدون VPN را تضمین نمی‌کند. آدرس نهایی باید روی اینترنت ثابت و موبایل مورد استفاده آزمایش شود.

مستندات رسمی:
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/get-started/direct-upload/
- https://developers.cloudflare.com/pages/configuration/custom-domains/

## بررسی توسعه

node --test tests/admin.test.mjs
python3 scripts/build.py

تست‌ها شامل ورود نامعتبر، جعل کوکی و رسید فایل، درخواست از دامنهٔ دیگر، بارگذاری ویدئو، انتشار هماهنگ فایل و محتوا، و جلوگیری از بازنویسی نسخهٔ تازه هستند. تأیید نهایی روی حساب واقعی نیاز به Secrets و استقرار زنده دارد.
