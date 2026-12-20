# پورتفولیوی مرتضی فروزان

سایت دو زبانه با میزبانی عمومی GitHub Pages و API فرم همکاری روی Cloudflare Pages.

پنل مدیریت و انتشار از داخل سایت حذف شده‌اند. تغییر محتوا از فایل content.json و فایل‌های assets در مخزن انجام می‌شود.

آدرس اصلی سایت (/) همیشه انگلیسی است؛ نسخهٔ فارسی از /fa.html باز می‌شود. آدرس قدیمی /en.html به / هدایت می‌شود. زبان بر اساس آدرس است و بدون تشخیص کشور یا تغییر براساس VPN کار می‌کند. دکمهٔ زبان هر دو نسخه را در دسترس نگه می‌دارد.

ساخت نسخه عمومی:

PORTFOLIO_PUBLIC_HOST=github-pages python scripts/build.py

بررسی:

npm test
python tests/build-layout.py

انتشار روی GitHub Pages با گردش کار Publish portfolio انجام می‌شود. حذف مسیرهای قدیمی مدیریت روی Cloudflare هم به انتشار Functions جدید نیاز دارد؛ راهنمای SETUP.fa.md را ببینید.
