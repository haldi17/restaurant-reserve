# سیستم رزرو کاوو لانژ

سیستم رزرو آنلاین رستوران کاوو لانژ با قابلیت‌های پیشرفته مدیریت رزرو، پرداخت آنلاین و پنل‌های مختلف برای کاربران.

## ویژگی‌ها

- ✅ رزرو آنلاین با انتخاب تاریخ، سانس، تعداد مهمان و سکشن
- ✅ سیستم مدیریت ظرفیت Real-time
- ✅ موتور قیمت‌گذاری شرطی (آخر هفته، روزهای خاص، رویدادها)
- ✅ پرداخت آنلاین با درگاه بانک سامان
- ✅ احراز هویت با SMS و OTP
- ✅ پنل مدیریت برای ادمین
- ✅ پنل کارکنان با به‌روزرسانی Real-time
- ✅ مدیریت مشتریان با گزارش‌گیری و نظرسنجی (همه مشتریان به‌صورت client)
- ✅ طراحی زیبا و Responsive با پشتیبانی RTL و فارسی
- ✅ تقویم شمسی (جلالی)

## تکنولوژی‌ها

- **Frontend**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS 4
- **State Management**: React Query, Zustand
- **Database**: PostgreSQL with Prisma ORM
- **Real-time**: Socket.io
- **Authentication**: JWT with SMS OTP
- **Payment**: Bank Saman Gateway
- **SMS**: dgtech24.com API

## نصب و راه‌اندازی

### پیش‌نیازها

- Node.js 18+ 
- PostgreSQL
- npm یا yarn

### مراحل نصب

1. کلون کردن پروژه:
```bash
git clone <repository-url>
cd cavo-next
```

2. نصب وابستگی‌ها:
```bash
npm install --legacy-peer-deps
```

3. تنظیم متغیرهای محیطی:
```bash
cp .env.example .env
```

سپس فایل `.env` را ویرایش کنید و مقادیر زیر را تنظیم کنید:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/cavo_reservation"
JWT_SECRET="your-secret-key"
SMS_API_URL="https://your-sms-gateway.example/sms"
SMS_API_KEY="your-sms-api-key"
SMS_CLIENT_ID="cavo"
BAND_SAMAN_MERCHANT_ID="your-merchant-id"
BAND_SAMAN_TERMINAL_ID="your-terminal-id"
BAND_SAMAN_SECRET_KEY="your-secret-key"
BAND_SAMAN_CALLBACK_URL="http://localhost:3000/api/payments/callback"
NEXTAUTH_URL="http://localhost:3000"
```

SMS gateway expects JSON body `{ client_id, intent, to, body }` with Bearer auth (`intent`: `OTP` | `TRANSACTIONAL` | `MARKETING`).

4. راه‌اندازی دیتابیس:
```bash
# Generate Prisma Client
npm run db:generate

# Push schema to database
npm run db:push

# Apply partial unique index for active table bookings (if using migrate)
# prisma/migrations/20260823120000_reservation_active_table_slot_uniq

# Seed initial data (sections and pricing rules)
npm run db:seed
```

5. اجرای پروژه:
```bash
npm run dev
```

پروژه در آدرس `http://localhost:3000` در دسترس خواهد بود.

### Tests

```bash
cp .env.test.example .env.test   # if needed
pnpm test:prepare                # Docker Postgres :5433 + schema + unique index
TZ=UTC pnpm test
```

## ساختار پروژه

```
/app
  /(auth)              # صفحات احراز هویت
  /(client)            # صفحات کاربری
  /admin               # پنل مدیریت
  /staff               # پنل کارکنان
  /client              # Client entry (redirects: admin → /admin/clients, others → /)
  /customer-club       # Redirects to /client (legacy)
  /api                 # API Routes
/components
  /ui                  # کامپوننت‌های UI
  /reservation         # کامپوننت‌های رزرو
/lib
  /db                  # Prisma Client
  /auth                # احراز هویت
  /pricing             # موتور قیمت‌گذاری
  /sms                 # سرویس SMS
  /payment             # درگاه پرداخت
/prisma
  schema.prisma        # Schema دیتابیس
  seed.ts              # داده‌های اولیه
```

## نقش‌های کاربری

- **Admin**: دسترسی کامل به پنل مدیریت
- **Staff**: مشاهده رزروها و به‌روزرسانی Real-time
- **Client**: رزرو میز، مشاهده تاریخچه، گزارش و نظر (همه مشتریان با نقش client)

## API Endpoints

### احراز هویت
- `POST /api/auth/send-otp` - ارسال کد تایید
- `POST /api/auth/verify-otp` - تایید کد
- `GET /api/auth/me` - اطلاعات کاربر
- `POST /api/auth/logout` - خروج

### رزرو
- `POST /api/reservations` - ایجاد رزرو
- `GET /api/reservations` - لیست رزروها
- `GET /api/reservations/[id]` - جزئیات رزرو
- `POST /api/reservations/[id]/cancel` - لغو رزرو

### پرداخت
- `POST /api/payments/initiate` - شروع پرداخت
- `GET /api/payments/callback` - Callback درگاه
- `GET /api/payments/[id]` - وضعیت پرداخت

### سکشن‌ها
- `GET /api/sections` - لیست سکشن‌ها
- `GET /api/sections/[id]/capacity` - ظرفیت سکشن
- `GET /api/sections/capacity` - بررسی ظرفیت

### قیمت‌گذاری
- `GET /api/pricing/calculate` - محاسبه قیمت
- `GET /api/pricing/rules` - قواعد قیمت‌گذاری
- `POST /api/pricing/rules` - ایجاد قاعده (Admin)

## اسکریپت‌ها

- `npm run dev` - اجرای محیط توسعه
- `npm run build` - ساخت پروژه
- `npm run start` - اجرای پروژه تولید
- `npm run db:generate` - تولید Prisma Client
- `npm run db:push` - اعمال Schema به دیتابیس
- `npm run db:migrate` - ایجاد Migration
- `npm run db:studio` - باز کردن Prisma Studio
- `npm run db:seed` - Seed داده‌های اولیه

## نکات مهم

1. **درگاه پرداخت**: کد درگاه بانک سامان به صورت نمونه نوشته شده است. باید با مستندات واقعی درگاه تطبیق داده شود.

2. **SMS**: API SMS با dgtech24.com یکپارچه شده است. کلید API را در `.env` تنظیم کنید.

3. **WebSocket**: برای استفاده از WebSocket در Next.js، نیاز به یک سرور جداگانه یا استفاده از Socket.io با Next.js API Routes است.

4. **RTL**: تمام صفحات به صورت RTL طراحی شده‌اند و از فونت فارسی Vazirmatn استفاده می‌کنند.

5. **تقویم شمسی**: از کتابخانه `date-fns-jalali` برای نمایش تاریخ شمسی استفاده شده است.

## توسعه

برای توسعه و افزودن ویژگی‌های جدید:

1. Schema دیتابیس را در `prisma/schema.prisma` به‌روزرسانی کنید
2. Migration ایجاد کنید: `npm run db:migrate`
3. API Routes را در `/app/api` اضافه کنید
4. کامپوننت‌های UI را در `/components` ایجاد کنید
5. صفحات را در `/app` اضافه کنید

## مجوز

این پروژه برای استفاده داخلی کاوو لانژ توسعه یافته است.
