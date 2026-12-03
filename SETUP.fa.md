# انتشار سایت و API

## سایت اصلی

مخزن Armin1557/portfolio با GitHub Actions روی GitHub Pages منتشر می‌شود. دامنه forouzanwork.ir و رکوردهای آروان حفظ می‌شوند.

## API موجود

api.forouzanwork.ir به پروژه portfolio-forouzan روی Cloudflare Pages متصل است. فرم همکاری حفظ شده و handler قدیمی /api/admin/* با پاسخ 404 جایگزین شده است. فایل‌های admin.html، editor.js و admin-auth.js در خروجی جدید نیستند.

برای اعمال حذف روی Cloudflare، نسخه تازه را با Functions در پروژه موجود منتشر کنید. گردش کار موجود در صورت تنظیم CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_API_TOKEN در تنظیمات خصوصی GitHub همان پروژه را منتشر می‌کند. اعتبارنامه را در مخزن یا چت قرار ندهید. هیچ حساب یا سرویس پولی لازم نیست.

پس از انتشار Cloudflare، مسیرهای /admin و /admin.html و /api/admin/session را بررسی کنید. رمز و توکن قدیمی مدیریت دیگر کاربرد ندارند؛ در تنظیمات خصوصی Cloudflare می‌توان ADMIN_PASSWORD، SESSION_SECRET و GITHUB_TOKEN مخصوص مدیریت را حذف کرد. متغیرهای ربات فرم همکاری را حفظ کنید.

تشخیص کشور از endpoint موجود CDN انجام می‌شود و وابسته به انتشار یک API جدید نیست. فقط کشور استفاده می‌شود؛ نیازی به اجازه موقعیت مکانی مرورگر نیست.
