import { PrismaClient, LocationType, PaymentFeature, UserRole } from "@prisma/client"
import { hashPassword } from "@/lib/auth/password"

const prisma = new PrismaClient()

const SEED_PASSWORD = "123456"

// Check for --only-holidays flag
const onlyHolidays = process.argv.includes("--only-holidays") || process.argv.includes("--holidays-only")

async function seedHolidays() {
  // Iranian holidays and important days
  // Dates are in Gregorian format (YYYY-MM-DD)
  // Source: https://www.timeanddate.com/holidays/iran/
  const iranianHolidays = [
    // ===== 2024 HOLIDAYS =====
    
    // Fixed Solar Hijri holidays
    { date: "2024-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
    { date: "2024-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
    { date: "2024-03-20", name: "عید نوروز", type: "national" },
    { date: "2024-03-21", name: "عید نوروز", type: "national" },
    { date: "2024-03-22", name: "عید نوروز", type: "national" },
    { date: "2024-03-23", name: "عید نوروز", type: "national" },
    { date: "2024-03-31", name: "روز جمهوری اسلامی", type: "national" },
    { date: "2024-06-03", name: "رحلت امام خمینی", type: "religious" },
    { date: "2024-06-04", name: "قیام 15 خرداد", type: "national" },
    
    // Islamic calendar holidays
    { date: "2024-01-24", name: "ولادت امام علی", type: "religious" },
    { date: "2024-02-08", name: "معراج پیامبر", type: "religious" },
    { date: "2024-02-25", name: "ولادت امام زمان", type: "religious" },
    { date: "2024-03-31", name: "شهادت امام علی", type: "religious" },
    { date: "2024-04-10", name: "عید فطر", type: "religious" },
    { date: "2024-04-11", name: "عید فطر", type: "religious" },
    { date: "2024-05-04", name: "شهادت امام جعفر صادق", type: "religious" },
    { date: "2024-06-17", name: "عید قربان", type: "religious" },
    { date: "2024-06-25", name: "عید غدیر", type: "religious" },
    { date: "2024-07-15", name: "تاسوعا", type: "religious" },
    { date: "2024-07-16", name: "عاشورا", type: "religious" },
    { date: "2024-08-25", name: "اربعین", type: "religious" },
    { date: "2024-09-03", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
    { date: "2024-09-04", name: "شهادت امام رضا", type: "religious" },
    { date: "2024-09-12", name: "شهادت امام حسن عسکری", type: "religious" },
    { date: "2024-09-21", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
    { date: "2024-12-05", name: "شهادت حضرت فاطمه", type: "religious" },
    
    // Cultural holidays
    { date: "2024-12-21", name: "شب یلدا", type: "cultural" },
    
    // ===== 2025 HOLIDAYS =====
    
    // Fixed Solar Hijri holidays
    { date: "2025-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
    { date: "2025-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
    { date: "2025-03-20", name: "عید نوروز", type: "national" },
    { date: "2025-03-21", name: "عید نوروز", type: "national" },
    { date: "2025-03-22", name: "عید نوروز", type: "national" },
    { date: "2025-03-23", name: "عید نوروز", type: "national" },
    { date: "2025-04-01", name: "روز جمهوری اسلامی", type: "national" },
    { date: "2025-06-04", name: "رحلت امام خمینی", type: "religious" },
    { date: "2025-06-05", name: "قیام 15 خرداد", type: "national" },
    
    // Islamic calendar holidays
    { date: "2025-01-13", name: "ولادت امام علی", type: "religious" },
    { date: "2025-01-28", name: "معراج پیامبر", type: "religious" },
    { date: "2025-02-14", name: "ولادت امام زمان", type: "religious" },
    { date: "2025-03-21", name: "شهادت امام علی", type: "religious" },
    { date: "2025-03-31", name: "عید فطر", type: "religious" },
    { date: "2025-04-01", name: "عید فطر", type: "religious" },
    { date: "2025-04-24", name: "شهادت امام جعفر صادق", type: "religious" },
    { date: "2025-06-06", name: "عید قربان", type: "religious" },
    { date: "2025-06-14", name: "عید غدیر", type: "religious" },
    { date: "2025-07-05", name: "تاسوعا", type: "religious" },
    { date: "2025-07-06", name: "عاشورا", type: "religious" },
    { date: "2025-08-14", name: "اربعین", type: "religious" },
    { date: "2025-08-23", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
    { date: "2025-08-24", name: "شهادت امام رضا", type: "religious" },
    { date: "2025-09-01", name: "شهادت امام حسن عسکری", type: "religious" },
    { date: "2025-09-10", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
    { date: "2025-11-24", name: "شهادت حضرت فاطمه", type: "religious" },
    
    // Cultural holidays
    { date: "2025-12-21", name: "شب یلدا", type: "cultural" },
    
    // ===== 2026 HOLIDAYS =====
    
    // Fixed Solar Hijri holidays
    { date: "2026-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
    { date: "2026-03-19", name: "روز ملی شدن صنعت نفت", type: "national" },
    { date: "2026-03-20", name: "عید نوروز", type: "national" },
    { date: "2026-03-21", name: "عید نوروز", type: "national" },
    { date: "2026-03-22", name: "عید نوروز", type: "national" },
    { date: "2026-03-23", name: "عید نوروز", type: "national" },
    { date: "2026-04-01", name: "روز جمهوری اسلامی", type: "national" },
    { date: "2026-06-04", name: "رحلت امام خمینی", type: "religious" },
    { date: "2026-06-05", name: "قیام 15 خرداد", type: "national" },
    
    // Islamic calendar holidays
    { date: "2026-01-02", name: "ولادت امام علی", type: "religious" },
    { date: "2026-01-17", name: "معراج پیامبر", type: "religious" },
    { date: "2026-02-03", name: "ولادت امام زمان", type: "religious" }, // Imam Mahdi's birthday - timeanddate.com
    { date: "2026-03-11", name: "شهادت امام علی", type: "religious" },
    { date: "2026-03-20", name: "عید فطر", type: "religious" },
    { date: "2026-03-21", name: "عید فطر", type: "religious" },
    { date: "2026-04-13", name: "شهادت امام جعفر صادق", type: "religious" },
    { date: "2026-05-27", name: "عید قربان", type: "religious" },
    { date: "2026-06-04", name: "عید غدیر", type: "religious" },
    { date: "2026-06-24", name: "تاسوعا", type: "religious" },
    { date: "2026-06-25", name: "عاشورا", type: "religious" },
    { date: "2026-08-04", name: "اربعین", type: "religious" },
    { date: "2026-08-12", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
    { date: "2026-08-14", name: "شهادت امام رضا", type: "religious" },
    { date: "2026-08-21", name: "شهادت امام حسن عسکری", type: "religious" },
    { date: "2026-08-30", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
    { date: "2026-11-13", name: "شهادت حضرت فاطمه", type: "religious" },
    { date: "2026-12-23", name: "ولادت امام علی", type: "religious" },
    
    // Cultural holidays
    { date: "2026-12-21", name: "شب یلدا", type: "cultural" },
    
    // ===== 2027 HOLIDAYS =====
    
    // Fixed Solar Hijri holidays
    { date: "2027-02-11", name: "روز پیروزی انقلاب اسلامی", type: "national" },
    { date: "2027-03-20", name: "روز ملی شدن صنعت نفت", type: "national" },
    { date: "2027-03-20", name: "عید نوروز", type: "national" },
    { date: "2027-03-21", name: "عید نوروز", type: "national" },
    { date: "2027-03-22", name: "عید نوروز", type: "national" },
    { date: "2027-03-23", name: "عید نوروز", type: "national" },
    { date: "2027-04-01", name: "روز جمهوری اسلامی", type: "national" },
    { date: "2027-06-04", name: "رحلت امام خمینی", type: "religious" },
    { date: "2027-06-05", name: "قیام 15 خرداد", type: "national" },
    
    // Islamic calendar holidays
    { date: "2027-01-06", name: "معراج پیامبر", type: "religious" },
    { date: "2027-01-24", name: "ولادت امام زمان", type: "religious" },
    { date: "2027-02-28", name: "شهادت امام علی", type: "religious" },
    { date: "2027-03-10", name: "عید فطر", type: "religious" },
    { date: "2027-03-11", name: "عید فطر", type: "religious" },
    { date: "2027-04-03", name: "شهادت امام جعفر صادق", type: "religious" },
    { date: "2027-05-17", name: "عید قربان", type: "religious" },
    { date: "2027-05-25", name: "عید غدیر", type: "religious" },
    { date: "2027-06-14", name: "تاسوعا", type: "religious" },
    { date: "2027-06-15", name: "عاشورا", type: "religious" },
    { date: "2027-07-25", name: "اربعین", type: "religious" },
    { date: "2027-08-02", name: "رحلت پیامبر و شهادت امام حسن", type: "religious" },
    { date: "2027-08-03", name: "شهادت امام رضا", type: "religious" },
    { date: "2027-08-11", name: "شهادت امام حسن عسکری", type: "religious" },
    { date: "2027-08-20", name: "ولادت پیامبر اکرم و امام جعفر صادق", type: "religious" },
    { date: "2027-11-03", name: "شهادت حضرت فاطمه", type: "religious" },
    { date: "2027-12-12", name: "ولادت امام علی", type: "religious" },
    { date: "2027-12-26", name: "معراج پیامبر", type: "religious" },
    
    // Cultural holidays
    { date: "2027-12-21", name: "شب یلدا", type: "cultural" },
  ]

  await prisma.appSettings.upsert({
    where: { key: "holidays" },
    update: {
      value: iranianHolidays,
      description: "Iranian holidays and important days (2024-2027) - Source: timeanddate.com",
    },
    create: {
      key: "holidays",
      value: iranianHolidays,
      description: "Iranian holidays and important days (2024-2027) - Source: timeanddate.com",
    },
  })

  console.log(`✅ Seeded ${iranianHolidays.length} Iranian holidays`)
}

async function main() {
  // If --only-holidays flag is set, only seed holidays
  if (onlyHolidays) {
    console.log("🌙 Seeding holidays only...")
    await seedHolidays()
    console.log("\n🎉 Holidays seeded successfully")
    return
  }

  // Otherwise, run full seed including holidays
  // Create default location
  const defaultLocation = await prisma.location.upsert({
    where: { id: "default-location" },
    update: {},
    create: {
      id: "default-location",
      name: "رستوران اصلی",
      type: LocationType.restaurant,
      description: "رستوران اصلی کاوو لانژ",
      isActive: true,
    },
  })

  console.log("✅ Default location created:", defaultLocation.name)

  // Create sections with locationId
  const sections = [
    {
      name: "A",
      locationId: defaultLocation.id,
      viewType: "بدون دید",
      minCapacity: 50,
      maxCapacity: 80,
      isBestView: false,
    },
    {
      name: "B",
      locationId: defaultLocation.id,
      viewType: "دید تقریبی",
      minCapacity: 45,
      maxCapacity: 65,
      isBestView: false,
    },
    {
      name: "C",
      locationId: defaultLocation.id,
      viewType: "دید کامل",
      minCapacity: 43,
      maxCapacity: 64,
      isBestView: true,
    },
    {
      name: "D",
      locationId: defaultLocation.id,
      viewType: "دید کامل",
      minCapacity: 24,
      maxCapacity: 42,
      isBestView: true,
    },
    {
      name: "E",
      locationId: defaultLocation.id,
      viewType: "دید محدود",
      minCapacity: 56,
      maxCapacity: 88,
      isBestView: false,
    },
    {
      name: "T",
      locationId: defaultLocation.id,
      viewType: "بدون دید",
      minCapacity: 18,
      maxCapacity: 20,
      isBestView: false,
    },
  ]

  const createdSections = []
  for (const section of sections) {
    const created = await prisma.section.upsert({
      where: { 
        name_locationId: {
          name: section.name,
          locationId: section.locationId,
        }
      },
      update: section,
      create: section,
    })
    createdSections.push(created)
  }

  console.log(`✅ Created ${createdSections.length} sections`)

  // Create default pricing rules for each section (weekday, weekend, default)
  for (const section of createdSections) {
    // Weekday pricing (Sunday-Thursday: 0,1,2,3,4)
    await prisma.pricingRule.upsert({
      where: {
        id: `section-${section.id}-weekday`,
      },
      update: {},
      create: {
        id: `section-${section.id}-weekday`,
        sectionId: section.id,
        dayOfWeek: [0, 1, 2, 3, 4], // Sunday-Thursday
        minReservePerPerson: 50000,
        minOrderPerPerson: 200000,
        isActive: true,
      },
    })

    // Weekend pricing (Friday-Saturday: 5,6)
    await prisma.pricingRule.upsert({
      where: {
        id: `section-${section.id}-weekend`,
      },
      update: {},
      create: {
        id: `section-${section.id}-weekend`,
        sectionId: section.id,
        dayOfWeek: [5, 6], // Friday-Saturday
        minReservePerPerson: 75000,
        minOrderPerPerson: 250000,
        isActive: true,
      },
    })

    // Default pricing (no dayOfWeek, no specificDate - applies always as fallback)
    await prisma.pricingRule.upsert({
      where: {
        id: `section-${section.id}-default`,
      },
      update: {},
      create: {
        id: `section-${section.id}-default`,
        sectionId: section.id,
        dayOfWeek: [],
        minReservePerPerson: 50000,
        minOrderPerPerson: 200000,
        isActive: true,
      },
    })
  }

  console.log("✅ Created pricing rules for all sections")

  // Create admin user
  const adminPhone = process.env.ADMIN_PHONE || "09123456789"
  const adminName = process.env.ADMIN_NAME || "مدیر سیستم"

  const adminPasswordHash = await hashPassword(SEED_PASSWORD)
  const adminUser = await prisma.user.upsert({
    where: { phone: adminPhone },
    update: {
      role: UserRole.admin,
      name: adminName,
      passwordHash: adminPasswordHash,
    },
    create: {
      phone: adminPhone,
      name: adminName,
      role: UserRole.admin,
      passwordHash: adminPasswordHash,
    },
  })

  console.log("✅ Admin user created:", adminUser.phone)

  // Create default app settings
  await prisma.appSettings.upsert({
    where: { key: "cancellation_hours" },
    update: {},
    create: {
      key: "cancellation_hours",
      value: 6,
      description: "تعداد ساعات قبل از رزرو که امکان لغو وجود دارد",
    },
  })

  await prisma.appSettings.upsert({
    where: { key: "refund_percentage" },
    update: {},
    create: {
      key: "refund_percentage",
      value: 100,
      description: "درصد بازگشت وجه در صورت لغو به موقع (0-100)",
    },
  })

  await prisma.appSettings.upsert({
    where: { key: "cancellation_policy" },
    update: {},
    create: {
      key: "cancellation_policy",
      value: "لغو رزرو فقط تا 6 ساعت قبل از سانس امکان‌پذیر است.",
      description: "متن سیاست لغو رزرو",
    },
  })

  console.log("✅ App settings created")

  // Payment gateways and method features (backfill + reservation online method)
  const bandSaman = await prisma.paymentGateway.upsert({
    where: { slug: "band_saman" },
    update: {},
    create: {
      slug: "band_saman",
      name: "درگاه سامان",
      isActive: true,
    },
  })
  console.log("✅ Payment gateway:", bandSaman.name)

  const existingMethods = await prisma.paymentMethod.findMany({
    include: { features: true },
  })
  for (const method of existingMethods) {
    const hasOrder = method.features.some((f) => f.feature === PaymentFeature.order)
    if (!hasOrder) {
      await prisma.paymentMethodFeature.upsert({
        where: {
          paymentMethodId_feature: { paymentMethodId: method.id, feature: PaymentFeature.order },
        },
        create: { paymentMethodId: method.id, feature: PaymentFeature.order, isActive: true },
        update: { isActive: true },
      })
    }
  }
  console.log("✅ Backfilled PaymentMethodFeature (order) for existing methods")

  const onlineSaman = await prisma.paymentMethod.findFirst({
    where: { type: "online", paymentGatewayId: bandSaman.id },
  })
  if (!onlineSaman) {
    await prisma.paymentMethod.create({
      data: {
        name: "پرداخت آنلاین سامان",
        type: "online",
        paymentGatewayId: bandSaman.id,
        isActive: true,
        sortOrder: 1000,
        features: {
          create: [
            { feature: PaymentFeature.reservation, isActive: true },
            { feature: PaymentFeature.order, isActive: false },
          ],
        },
      },
    })
    console.log("✅ Created payment method: پرداخت آنلاین سامان (reservation)")
  }

  // Seed Iranian holidays
  await seedHolidays()

  // Create sample staff, kitchen, and POS users (password: 123456)
  const staffPasswordHash = await hashPassword(SEED_PASSWORD)
  const staffPhone = process.env.STAFF_PHONE || "09111111111"
  const staffUser = await prisma.user.upsert({
    where: { phone: staffPhone },
    update: {
      role: UserRole.staff,
      name: "کارمند نمونه",
      passwordHash: staffPasswordHash,
    },
    create: {
      phone: staffPhone,
      name: "کارمند نمونه",
      role: UserRole.staff,
      passwordHash: staffPasswordHash,
    },
  })

  const kitchenPhone = process.env.KITCHEN_PHONE || "09122222222"
  const kitchenUser = await prisma.user.upsert({
    where: { phone: kitchenPhone },
    update: {
      role: UserRole.kitchen,
      name: "کاربر آشپزخانه",
      passwordHash: staffPasswordHash,
    },
    create: {
      phone: kitchenPhone,
      name: "کاربر آشپزخانه",
      role: UserRole.kitchen,
      passwordHash: staffPasswordHash,
    },
  })

  const posPhone = process.env.POS_PHONE || "09133333333"
  const posUser = await prisma.user.upsert({
    where: { phone: posPhone },
    update: {
      role: UserRole.pos,
      name: "کاربر صندوق",
      passwordHash: staffPasswordHash,
    },
    create: {
      phone: posPhone,
      name: "کاربر صندوق",
      role: UserRole.pos,
      passwordHash: staffPasswordHash,
    },
  })

  // Assign staff to some sections
  if (createdSections.length > 0) {
    await prisma.staffSectionAssignment.upsert({
      where: {
        staffId_sectionId: {
          staffId: staffUser.id,
          sectionId: createdSections[0].id,
        },
      },
      update: {},
      create: {
        staffId: staffUser.id,
        sectionId: createdSections[0].id,
        assignedBy: adminUser.id,
      },
    })

    if (createdSections.length > 1) {
      await prisma.staffSectionAssignment.upsert({
        where: {
          staffId_sectionId: {
            staffId: staffUser.id,
            sectionId: createdSections[1].id,
          },
        },
        update: {},
        create: {
          staffId: staffUser.id,
          sectionId: createdSections[1].id,
          assignedBy: adminUser.id,
        },
      })
    }
  }

  console.log("✅ Staff, kitchen, and POS users created (password: 123456)")

  // Create sample couriers and assign to default location
  const couriersSeed = [
    { name: "پیک نمونه ۱", phone: "09144444441" },
    { name: "پیک نمونه ۲", phone: "09144444442" },
    { name: "پیک نمونه ۳", phone: "09144444443" },
  ]
  const createdCouriers = []
  for (const c of couriersSeed) {
    let courier = await prisma.courier.findFirst({ where: { phone: c.phone } })
    if (!courier) {
      courier = await prisma.courier.create({
        data: { name: c.name, phone: c.phone, isActive: true },
      })
    } else {
      courier = await prisma.courier.update({
        where: { id: courier.id },
        data: { name: c.name, isActive: true },
      })
    }
    createdCouriers.push(courier)
    await prisma.courierLocationAssignment.upsert({
      where: {
        courierId_locationId: {
          courierId: courier.id,
          locationId: defaultLocation.id,
        },
      },
      update: {},
      create: {
        courierId: courier.id,
        locationId: defaultLocation.id,
        assignedBy: adminUser.id,
      },
    })
  }
  console.log(`✅ Created ${createdCouriers.length} couriers and assigned to location: ${defaultLocation.name}`)

  console.log("\n🎉 Seed data created successfully")
  console.log(`\n✅ Admin user:`)
  console.log(`   Phone: ${adminUser.phone}`)
  console.log(`   Name: ${adminUser.name}`)
  console.log(`   Role: ${adminUser.role}`)
  console.log(`\n✅ Staff user:`)
  console.log(`   Phone: ${staffUser.phone}`)
  console.log(`   Name: ${staffUser.name}`)
  console.log(`   Assigned sections: ${createdSections.slice(0, 2).map(s => s.name).join(", ")}`)
  console.log(`\n✅ Kitchen user:`)
  console.log(`   Phone: ${kitchenUser.phone}`)
  console.log(`   Name: ${kitchenUser.name}`)
  console.log(`\n✅ POS user:`)
  console.log(`   Phone: ${posUser.phone}`)
  console.log(`   Name: ${posUser.name}`)
  console.log(`\n✅ Couriers: ${createdCouriers.length} (assigned to ${defaultLocation.name})`)
  console.log(`\n🔑 Password for all: ${SEED_PASSWORD}`)
  console.log(`   Admin: ${adminUser.phone} | Staff: ${staffUser.phone} | Kitchen: ${kitchenPhone} | POS: ${posPhone}`)
  console.log(`   Then access: http://localhost:3000/admin`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
