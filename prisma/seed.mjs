import {
  AttendanceSource,
  AttendanceStatus,
  AttendanceType,
  MemberBalanceLedgerType,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Plan,
  PrismaClient,
  ProductAvailability,
  ProductOptionType,
  Role,
  StockLogType,
  SubscriptionStatus,
  TransactionStatus
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password123!";
const DEMO_OUTLET_SLUG = "kopi-senja";
const DEMO_ORDER_PREFIX = "DEMO-";
const DEMO_STOCK_LOG_NOTE = "DEMO_SEED_INITIAL_STOCK";
const DEMO_MEMBER_LEDGER_NOTE = "DEMO_SEED_MEMBER_BALANCE";
const DEMO_ATTENDANCE_NOTE = "DEMO_SEED_ATTENDANCE";

const tableTokens = [
  "K7F9A2P9",
  "K7F9A2Q2",
  "K7F9A2Q3",
  "K7F9A2Q4",
  "K7F9A2Q5",
  "K7F9A2Q6",
  "K7F9A2Q7",
  "K7F9A2Q8",
  "K7F9A2Q9",
  "K7F9A2R1",
  "K7F9A2R2",
  "K7F9A2R3"
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const outlet = await seedOutlet();
  await disableOldDemoSystemAdmin();

  const users = await seedUsers(outlet.id, passwordHash);
  const tables = await seedTables(outlet.id);
  const categories = await seedCategories(outlet.id);
  const products = await seedProducts(outlet.id, categories, users.admin.id);
  const members = await seedMembers(outlet.id);

  await seedOrdersAndTransactions(outlet.id, products, tables, users, members);
  await seedAttendance(outlet.id, users.memberships);
  await seedSubscription(outlet.id);

  console.log(`Seeded ${Object.keys(users.byEmail).length} demo users.`);
  console.log(`Seeded ${Object.keys(categories).length} demo categories.`);
  console.log(`Seeded ${products.length} demo products.`);
  console.log(`Seeded ${tables.length} demo tables.`);
  console.log(`Seeded ${members.length} demo members.`);
  console.log("Seed complete");
}

async function seedOutlet() {
  return prisma.outlet.upsert({
    where: { slug: DEMO_OUTLET_SLUG },
    update: {
      name: "Kopi Senja",
      brandName: "Outletmu",
      type: "cafe",
      address: "Jl. Braga No. 27",
      city: "Bandung",
      whatsapp: "6281291960227",
      phone: "+62 812-8822-1001",
      isOpen: true,
      openHours: "08.00 - 22.00",
      coverUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=82",
      timezone: "Asia/Jakarta",
      averagePrepTimeMinutes: 18,
      taxRate: 10,
      serviceRate: 5,
      qrisEnabled: true,
      receiptPaperSize: "58mm",
      receiptAutoPrint: false
    },
    create: {
      slug: DEMO_OUTLET_SLUG,
      name: "Kopi Senja",
      brandName: "Outletmu",
      type: "cafe",
      address: "Jl. Braga No. 27",
      city: "Bandung",
      whatsapp: "6281291960227",
      phone: "+62 812-8822-1001",
      isOpen: true,
      openHours: "08.00 - 22.00",
      coverUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=82",
      timezone: "Asia/Jakarta",
      averagePrepTimeMinutes: 18,
      taxRate: 10,
      serviceRate: 5,
      qrisEnabled: true,
      receiptPaperSize: "58mm",
      receiptAutoPrint: false
    }
  });
}

async function seedUsers(outletId, passwordHash) {
  const userData = [
    {
      key: "admin",
      email: "admin@tokomu.test",
      name: "Admin Tokomu",
      role: Role.ADMIN,
      isSystemAdmin: true
    },
    {
      key: "owner",
      email: "owner@outletmu.test",
      name: "Owner Kopi Senja",
      role: Role.OWNER,
      isSystemAdmin: false
    },
    {
      key: "manager",
      email: "manager@outletmu.test",
      name: "Manager Kopi Senja",
      role: Role.MANAGER,
      isSystemAdmin: false
    },
    {
      key: "cashier",
      email: "kasir@outletmu.test",
      name: "Kasir Kopi Senja",
      role: Role.CASHIER,
      isSystemAdmin: false,
      whatsappPhone: "6281291960227"
    },
    {
      key: "kitchen",
      email: "kitchen@outletmu.test",
      name: "Kitchen Kopi Senja",
      role: Role.KITCHEN,
      isSystemAdmin: false,
      whatsappPhone: "6281291960228"
    },
    {
      key: "staff",
      email: "staff@outletmu.test",
      name: "Staff Kopi Senja",
      role: Role.STAFF,
      isSystemAdmin: false,
      whatsappPhone: "6281291960229"
    }
  ];

  const byEmail = {};
  const byKey = {};
  const memberships = {};

  for (const user of userData) {
    const createdUser = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        passwordHash,
        isActive: true,
        isSystemAdmin: user.isSystemAdmin,
        twoFactorEnabled: false,
        twoFactorRequired: false,
        twoFactorSecret: null,
        twoFactorConfirmedAt: null
      },
      create: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash,
        isActive: true,
        isSystemAdmin: user.isSystemAdmin,
        twoFactorEnabled: false,
        twoFactorRequired: false
      }
    });

    const membership = await prisma.outletMember.upsert({
      where: { outletId_userId: { outletId, userId: createdUser.id } },
      update: {
        role: user.role,
        whatsappPhone: user.whatsappPhone ?? null,
        isActive: true
      },
      create: {
        outletId,
        userId: createdUser.id,
        role: user.role,
        whatsappPhone: user.whatsappPhone ?? null,
        isActive: true
      }
    });

    byEmail[user.email] = createdUser;
    byKey[user.key] = createdUser;
    memberships[user.key] = membership;
  }

  return {
    ...byKey,
    byEmail,
    memberships
  };
}

async function seedTables(outletId) {
  const tables = [];

  for (let index = 1; index <= 12; index += 1) {
    const number = String(index).padStart(2, "0");
    const table = await prisma.outletTable.upsert({
      where: { outletId_number: { outletId, number } },
      update: {
        name: `Meja ${number}`,
        token: tableTokens[index - 1],
        capacity: index <= 4 ? 2 : index <= 10 ? 4 : 6,
        area: index <= 8 ? "Indoor" : "Outdoor",
        isActive: true
      },
      create: {
        outletId,
        number,
        name: `Meja ${number}`,
        token: tableTokens[index - 1],
        capacity: index <= 4 ? 2 : index <= 10 ? 4 : 6,
        area: index <= 8 ? "Indoor" : "Outdoor",
        isActive: true
      }
    });
    tables.push(table);
  }

  return tables;
}

async function seedCategories(outletId) {
  const categoryData = [
    ["kopiPanas", "Kopi Panas", "kopi-panas", "Kopi panas berbasis espresso", 1],
    ["kopiDingin", "Kopi Dingin", "kopi-dingin", "Kopi dingin dan cold brew", 2],
    ["nonCoffee", "Non Coffee", "non-coffee", "Minuman susu, coklat, matcha, dan taro", 3],
    ["tea", "Tea", "tea", "Pilihan teh panas dan dingin", 4],
    ["signature", "Signature Drink", "signature-drink", "Minuman signature Kopi Senja", 5],
    ["snack", "Snack", "snack", "Camilan pendamping kopi", 6],
    ["riceBowl", "Rice Bowl", "rice-bowl", "Rice bowl dan makanan ringan", 7],
    ["dessert", "Dessert", "dessert", "Dessert dan pastry manis", 8],
    ["addon", "Add-on", "add-on", "Tambahan menu", 9]
  ];

  const categories = {};
  for (const [key, name, slug, description, sortOrder] of categoryData) {
    categories[key] = await prisma.category.upsert({
      where: { outletId_slug: { outletId, slug } },
      update: {
        name,
        description,
        sortOrder,
        isActive: true
      },
      create: {
        outletId,
        name,
        slug,
        description,
        sortOrder,
        isActive: true
      }
    });
  }

  await prisma.category.updateMany({
    where: {
      outletId,
      slug: { in: ["black-coffee", "coffee-milk", "tea-fresh", "main-course"] }
    },
    data: { isActive: false }
  });

  return categories;
}

async function seedProducts(outletId, categories, createdById) {
  const productImages = {
    coffeeHot: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
    coffeeIced: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=80",
    nonCoffee: "https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?auto=format&fit=crop&w=900&q=80",
    tea: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80",
    snack: "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=900&q=80",
    main: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
    dessert: "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=80",
    addon: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80"
  };

  const data = [
    ["COF-HOT-ESP", "Espresso", "kopiPanas", 18000, 6000, 82, productImages.coffeeHot],
    ["COF-HOT-AMR", "Americano Hot", "kopiPanas", 22000, 7000, 78, productImages.coffeeHot],
    ["COF-ICE-AMR", "Americano Ice", "kopiDingin", 24000, 8000, 74, productImages.coffeeIced],
    ["COF-HOT-CAP", "Cappuccino", "kopiPanas", 28000, 10000, 56, productImages.coffeeHot],
    ["COF-HOT-LAT", "Cafe Latte", "kopiPanas", 28000, 10000, 58, productImages.coffeeHot],
    ["COF-ICE-LAT", "Iced Cafe Latte", "kopiDingin", 30000, 11000, 62, productImages.coffeeIced],
    ["SIG-VAN-LAT", "Vanilla Latte", "signature", 32000, 12000, 44, productImages.coffeeIced],
    ["SIG-CAR-LAT", "Caramel Latte", "signature", 33000, 12500, 42, productImages.coffeeIced],
    ["SIG-HAZ-LAT", "Hazelnut Latte", "signature", 33000, 12500, 38, productImages.coffeeIced],
    ["SIG-MOC-LAT", "Mocha", "signature", 34000, 13000, 36, productImages.coffeeHot],
    ["SIG-KSG-ARN", "Kopi Susu Gula Aren", "signature", 29000, 10500, 90, productImages.coffeeIced],
    ["SIG-KSG-PDN", "Kopi Susu Pandan", "signature", 31000, 11500, 46, productImages.coffeeIced],
    ["SIG-KSG-BTR", "Kopi Susu Butterscotch", "signature", 33000, 12500, 40, productImages.coffeeIced],
    ["COF-ICE-SHK", "Iced Shaken Coffee", "kopiDingin", 30000, 11000, 32, productImages.coffeeIced],
    ["COF-COLD-BRW", "Cold Brew", "kopiDingin", 35000, 13000, 4, productImages.coffeeIced],
    ["DST-AFF-GEL", "Affogato", "dessert", 32000, 12000, 16, productImages.dessert],
    ["NCO-MAT-LAT", "Matcha Latte", "nonCoffee", 32000, 12000, 45, productImages.nonCoffee],
    ["NCO-CHO-LAT", "Chocolate Latte", "nonCoffee", 30000, 11000, 48, productImages.nonCoffee],
    ["NCO-RED-LAT", "Red Velvet Latte", "nonCoffee", 31000, 11500, 35, productImages.nonCoffee],
    ["NCO-TAR-LAT", "Taro Latte", "nonCoffee", 30000, 11000, 34, productImages.nonCoffee],
    ["TEA-THA-ICE", "Thai Tea", "tea", 24000, 8000, 65, productImages.tea],
    ["TEA-LEM-ICE", "Lemon Tea", "tea", 20000, 6000, 70, productImages.tea],
    ["TEA-LYC-EG", "Lychee Tea", "tea", 25000, 8500, 54, productImages.tea],
    ["TEA-PCH-ICE", "Peach Tea", "tea", 25000, 8500, 50, productImages.tea],
    ["TEA-GRN-HOT", "Green Tea", "tea", 24000, 8000, 42, productImages.tea],
    ["WTR-MIN-600", "Mineral Water", "nonCoffee", 8000, 3000, 100, productImages.nonCoffee],
    ["SNK-FRF-REG", "French Fries", "snack", 25000, 10000, 34, productImages.snack],
    ["SNK-CHW-BBQ", "Chicken Wings", "snack", 35000, 17000, 18, productImages.snack],
    ["SNK-ONR-REG", "Onion Rings", "snack", 24000, 9000, 26, productImages.snack],
    ["SNK-CRC-CRP", "Cireng Crispy", "snack", 22000, 8000, 44, productImages.snack],
    ["SNK-PSG-GRG", "Pisang Goreng", "snack", 23000, 8500, 30, productImages.snack],
    ["SNK-RTB-CKL", "Roti Bakar Coklat", "snack", 24000, 9000, 29, productImages.snack],
    ["SNK-RTB-KJU", "Roti Bakar Keju", "snack", 25000, 9500, 24, productImages.snack],
    ["SNK-TST-BEF", "Toast Beef Egg", "snack", 34000, 16000, 17, productImages.snack],
    ["SNK-TST-CHK", "Toast Chicken Mayo", "snack", 32000, 15000, 18, productImages.snack],
    ["SNK-CRS-BTR", "Croissant Butter", "snack", 26000, 11000, 20, productImages.snack],
    ["DST-CRS-ALM", "Croissant Almond", "dessert", 32000, 14000, 3, productImages.dessert],
    ["RBO-AYM-MTH", "Nasi Ayam Sambal Matah", "riceBowl", 38000, 19000, 24, productImages.main],
    ["RBO-TRK-CHK", "Rice Bowl Teriyaki", "riceBowl", 39000, 19500, 26, productImages.main],
    ["RBO-BLP-CHK", "Rice Bowl Blackpepper", "riceBowl", 39000, 19500, 22, productImages.main],
    ["RBO-KTS-CHK", "Rice Bowl Chicken Katsu", "riceBowl", 42000, 21000, 20, productImages.main],
    ["RBO-MIE-TKM", "Mie Goreng Tokomu", "riceBowl", 32000, 14000, 28, productImages.main],
    ["RBO-SPG-BLG", "Spaghetti Bolognese", "riceBowl", 40000, 20000, 15, productImages.main],
    ["RBO-MAC-CHS", "Mac and Cheese", "riceBowl", 38000, 18000, 14, productImages.main],
    ["RBO-SLD-FRS", "Salad Fresh", "riceBowl", 34000, 15000, 2, productImages.main],
    ["DST-BRW-CHC", "Brownies", "dessert", 24000, 9000, 32, productImages.dessert],
    ["DST-CHK-CLS", "Cheesecake", "dessert", 34000, 15000, 12, productImages.dessert],
    ["DST-PDG-CKL", "Pudding Coklat", "dessert", 18000, 6000, 30, productImages.dessert],
    ["ADD-ESP-SHT", "Extra Shot Espresso", "addon", 8000, 3000, 95, productImages.addon],
    ["ADD-ICE-CRM", "Extra Ice Cream", "addon", 10000, 4000, 5, productImages.dessert]
  ];

  const currentSkus = data.map(([sku]) => sku);
  await prisma.product.updateMany({
    where: {
      outletId,
      sku: { notIn: currentSkus },
      OR: [
        { sku: { startsWith: "COF-" } },
        { sku: { startsWith: "SIG-" } },
        { sku: { startsWith: "NCO-" } },
        { sku: { startsWith: "TEA-" } },
        { sku: { startsWith: "WTR-" } },
        { sku: { startsWith: "SNK-" } },
        { sku: { startsWith: "PST-" } },
        { sku: { startsWith: "MAIN-" } },
        { sku: { startsWith: "RBO-" } },
        { sku: { startsWith: "DST-" } },
        { sku: { startsWith: "ADD-" } }
      ]
    },
    data: {
      availability: ProductAvailability.HIDDEN,
      isActive: false
    }
  });

  const products = [];
  for (const [sku, name, categoryKey, price, cost, stock, image] of data) {
    products.push(
      await upsertProduct(outletId, categories[categoryKey].id, {
        sku,
        name,
        description: `${name} dari kategori ${categories[categoryKey].name} untuk demo operasional Kopi Senja.`,
        price,
        cost,
        image,
        badges: badgesForCategory(categoryKey),
        stock,
        lowStockThreshold: stock <= 5 ? 8 : categoryKey === "addon" ? 15 : 10,
        options: optionsForProduct(categoryKey, name)
      })
    );
  }

  await seedInitialStockLogs(outletId, products, createdById);

  const count = await prisma.product.count({
    where: {
      outletId,
      sku: { in: currentSkus },
      isActive: true,
      availability: ProductAvailability.AVAILABLE
    }
  });

  if (count !== data.length) {
    throw new Error(`Expected ${data.length} active demo products, got ${count}.`);
  }

  return products;
}

async function seedInitialStockLogs(outletId, products, createdById) {
  await prisma.stockLog.deleteMany({
    where: {
      outletId,
      note: DEMO_STOCK_LOG_NOTE
    }
  });

  for (const product of products) {
    await prisma.stockLog.create({
      data: {
        outletId,
        productId: product.id,
        type: StockLogType.OPNAME,
        quantity: product.stock,
        previousStock: 0,
        newStock: product.stock,
        note: DEMO_STOCK_LOG_NOTE,
        createdById
      }
    });
  }
}

async function seedMembers(outletId) {
  const memberData = [
    { name: "Budi Santoso", phone: "081234567890", balance: 100000 },
    { name: "Siti Aminah", phone: "081298765432", balance: 50000 },
    { name: "Andi Pratama", phone: "081211112222", balance: 0 }
  ];

  const members = [];

  for (const member of memberData) {
    const saved = await prisma.customerMember.upsert({
      where: { outletId_phone: { outletId, phone: member.phone } },
      update: {
        name: member.name,
        balance: member.balance,
        isActive: true,
        deletedAt: null,
        role: Role.MEMBER
      },
      create: {
        outletId,
        name: member.name,
        phone: member.phone,
        balance: member.balance,
        isActive: true,
        role: Role.MEMBER
      }
    });

    await prisma.customerMemberBalanceLedger.deleteMany({
      where: {
        memberId: saved.id,
        note: DEMO_MEMBER_LEDGER_NOTE
      }
    });

    if (member.balance > 0) {
      await prisma.customerMemberBalanceLedger.create({
        data: {
          memberId: saved.id,
          outletId,
          type: MemberBalanceLedgerType.TOPUP,
          amount: member.balance,
          balanceBefore: 0,
          balanceAfter: member.balance,
          referenceId: `DEMO-TOPUP-${saved.id}`,
          note: DEMO_MEMBER_LEDGER_NOTE
        }
      });
    }

    members.push(saved);
  }

  return members;
}

async function seedOrdersAndTransactions(outletId, products, tables, users, members) {
  await prisma.order.deleteMany({
    where: {
      outletId,
      code: { startsWith: DEMO_ORDER_PREFIX }
    }
  });

  const bySku = new Map(products.map((product) => [product.sku, product]));
  const orderSpecs = [
    paidOrder("DEMO-TODAY-001", 0, 9, 10, PaymentMethod.CASH, users.cashier, tables[0], members[0], [["SIG-KSG-ARN", 2], ["SNK-FRF-REG", 1]], 600),
    paidOrder("DEMO-TODAY-002", 0, 10, 5, PaymentMethod.QRIS, users.cashier, tables[1], null, [["COF-ICE-AMR", 2], ["DST-BRW-CHC", 2]]),
    paidOrder("DEMO-TODAY-003", 0, 11, 20, PaymentMethod.MEMBER_BALANCE, users.cashier, tables[2], members[1], [["NCO-MAT-LAT", 1], ["SNK-RTB-KJU", 1]]),
    paidOrder("DEMO-TODAY-004", 0, 12, 35, PaymentMethod.CASH, users.cashier, tables[3], null, [["RBO-TRK-CHK", 2], ["TEA-LEM-ICE", 2]], 1000),
    paidOrder("DEMO-TODAY-005", 0, 13, 45, PaymentMethod.QRIS, users.owner, tables[4], null, [["COF-HOT-CAP", 1], ["DST-CHK-CLS", 1]]),
    paidOrder("DEMO-TODAY-006", 0, 14, 25, PaymentMethod.CASH, users.cashier, tables[5], null, [["RBO-KTS-CHK", 1], ["TEA-LYC-EG", 1]], 800),
    paidOrder("DEMO-TODAY-007", 0, 15, 10, PaymentMethod.MEMBER_BALANCE, users.cashier, tables[6], members[0], [["SIG-CAR-LAT", 1], ["SNK-TST-CHK", 1]]),
    paidOrder("DEMO-TODAY-008", 0, 16, 30, PaymentMethod.QRIS, users.manager, tables[7], null, [["COF-COLD-BRW", 1], ["DST-PDG-CKL", 2]]),
    paidOrder("DEMO-WEEK-001", 2, 10, 15, PaymentMethod.CASH, users.cashier, tables[0], null, [["COF-HOT-AMR", 2], ["SNK-CRC-CRP", 1]], 500),
    paidOrder("DEMO-WEEK-002", 4, 13, 50, PaymentMethod.QRIS, users.cashier, tables[1], null, [["RBO-AYM-MTH", 1], ["TEA-PCH-ICE", 1]]),
    paidOrder("DEMO-WEEK-003", 6, 18, 5, PaymentMethod.CASH, users.manager, tables[2], members[1], [["SIG-MOC-LAT", 1], ["DST-AFF-GEL", 1]], 700),
    paidOrder("DEMO-WEEK-004", 7, 9, 45, PaymentMethod.MEMBER_BALANCE, users.cashier, tables[3], members[0], [["NCO-CHO-LAT", 2], ["SNK-ONR-REG", 1]]),
    paidOrder("DEMO-MONTH-001", 12, 11, 25, PaymentMethod.QRIS, users.cashier, tables[4], null, [["RBO-SPG-BLG", 1], ["TEA-GRN-HOT", 1]]),
    paidOrder("DEMO-MONTH-002", 18, 14, 35, PaymentMethod.CASH, users.cashier, tables[5], null, [["RBO-MAC-CHS", 1], ["WTR-MIN-600", 2]], 500),
    paidOrder("DEMO-MONTH-003", 24, 16, 20, PaymentMethod.QRIS, users.owner, tables[6], null, [["SNK-CHW-BBQ", 1], ["COF-ICE-SHK", 1]]),
    paidOrder("DEMO-MONTH-004", 29, 10, 55, PaymentMethod.CASH, users.manager, tables[7], members[1], [["RBO-BLP-CHK", 1], ["TEA-THA-ICE", 1]], 600),
    paidOrder("DEMO-ACTIVE-COMPLETED", 0, 17, 15, PaymentMethod.CASH, users.cashier, tables[8], null, [["COF-HOT-LAT", 1], ["SNK-PSG-GRG", 1]], 500),
    openOrder("DEMO-ACTIVE-WAITING", OrderStatus.WAITING, tables[9], [["COF-ICE-LAT", 1], ["SNK-FRF-REG", 1]]),
    openOrder("DEMO-ACTIVE-PROCESSING", OrderStatus.PROCESSING, tables[10], [["RBO-MIE-TKM", 1], ["TEA-LEM-ICE", 1]]),
    openOrder("DEMO-ACTIVE-READY", OrderStatus.READY, tables[11], [["NCO-TAR-LAT", 1], ["DST-BRW-CHC", 1]]),
    openOrder("DEMO-ACTIVE-CANCELLED", OrderStatus.CANCELLED, tables[2], [["SNK-RTB-CKL", 1]])
  ];

  for (const spec of orderSpecs) {
    await createDemoOrder(outletId, bySku, spec);
  }
}

function paidOrder(code, daysAgo, hour, minute, paymentMethod, cashier, table, member, items, cashRoundUpUnits = 0) {
  return {
    code,
    source: OrderSource.POS,
    status: OrderStatus.COMPLETED,
    paymentStatus: PaymentStatus.PAID,
    paymentMethod,
    cashierId: cashier.id,
    tableId: table.id,
    customerMemberId: member?.id ?? null,
    customerName: member?.name ?? "Walk-in",
    items,
    createdAt: dateDaysAgo(daysAgo, hour, minute),
    paidAt: dateDaysAgo(daysAgo, hour, minute + 12),
    cashRoundUpUnits
  };
}

function openOrder(code, status, table, items) {
  const createdAt = dateDaysAgo(0, 18, 5 + Math.floor(Math.random() * 10));
  return {
    code,
    source: OrderSource.POS,
    status,
    paymentStatus: PaymentStatus.UNPAID,
    paymentMethod: null,
    cashierId: null,
    tableId: table.id,
    customerMemberId: null,
    customerName: "Walk-in",
    items,
    createdAt,
    paidAt: null,
    cashRoundUpUnits: 0
  };
}

async function createDemoOrder(outletId, bySku, spec) {
  const orderItems = spec.items.map(([sku, quantity]) => {
    const product = bySku.get(sku);
    if (!product) throw new Error(`Missing demo product SKU ${sku}`);
    return {
      product,
      quantity,
      totalPrice: product.price * quantity,
      totalCost: product.cost * quantity
    };
  });

  const subtotal = orderItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const serviceCharge = Math.round(subtotal * 0.05);
  const tax = Math.round((subtotal + serviceCharge) * 0.1);
  const total = subtotal + serviceCharge + tax;

  const order = await prisma.order.create({
    data: {
      outletId,
      tableId: spec.tableId,
      cashierId: spec.cashierId,
      customerMemberId: spec.customerMemberId,
      code: spec.code,
      source: spec.source,
      customerName: spec.customerName,
      notes: spec.code.startsWith("DEMO-ACTIVE") ? "Order demo untuk testing status." : "Transaksi demo laporan.",
      subtotal,
      serviceCharge,
      tax,
      total,
      status: spec.status,
      paymentStatus: spec.paymentStatus,
      paymentMethod: spec.paymentMethod,
      createdAt: spec.createdAt,
      items: {
        create: orderItems.map(({ product, quantity, totalPrice, totalCost }) => ({
          productId: product.id,
          productName: product.name,
          categoryId: product.categoryId,
          image: product.image,
          basePrice: product.price,
          quantity,
          totalPrice,
          unitCost: product.cost,
          totalCost
        }))
      }
    }
  });

  if (spec.paymentStatus === PaymentStatus.PAID && spec.paymentMethod) {
    const paidAmount =
      spec.paymentMethod === PaymentMethod.CASH ? roundUpTo(total, spec.cashRoundUpUnits || 500) : total;
    await prisma.transaction.create({
      data: {
        outletId,
        orderId: order.id,
        amount: total,
        paidAmount,
        changeAmount: Math.max(0, paidAmount - total),
        method: spec.paymentMethod,
        status: TransactionStatus.SUCCESS,
        paidAt: spec.paidAt,
        cashierId: spec.cashierId,
        createdAt: spec.paidAt ?? spec.createdAt
      }
    });
  }
}

async function seedAttendance(outletId, memberships) {
  await prisma.attendanceLog.deleteMany({
    where: {
      outletId,
      note: DEMO_ATTENDANCE_NOTE
    }
  });

  const samples = [
    [memberships.staff, AttendanceType.CHECK_IN, 0, 8, 1, true, AttendanceStatus.VALID, 0.34, null],
    [memberships.staff, AttendanceType.CHECK_OUT, 0, 17, 5, true, AttendanceStatus.VALID, 0.36, null],
    [memberships.cashier, AttendanceType.CHECK_IN, 0, 7, 52, true, AttendanceStatus.VALID, 0.39, null],
    [memberships.kitchen, AttendanceType.CHECK_IN, 0, 8, 12, false, AttendanceStatus.NEED_REVIEW, 0.52, "Pencahayaan kurang jelas"],
    [memberships.manager, AttendanceType.CHECK_IN, 1, 8, 4, true, AttendanceStatus.VALID, 0.33, null],
    [memberships.manager, AttendanceType.CHECK_OUT, 1, 17, 12, true, AttendanceStatus.VALID, 0.37, null]
  ];

  for (const [staff, type, daysAgo, hour, minute, faceVerified, status, faceDistance, faceFailureReason] of samples) {
    if (!staff) continue;
    await prisma.attendanceLog.create({
      data: {
        outletId,
        staffId: staff.id,
        userId: staff.userId,
        type,
        source: AttendanceSource.WEB_FACE,
        messageTimestamp: dateDaysAgo(daysAgo, hour, minute),
        recordedAt: dateDaysAgo(daysAgo, hour, minute + 1),
        note: DEMO_ATTENDANCE_NOTE,
        status,
        faceVerified,
        faceDistance,
        faceFailureReason
      }
    });
  }
}

async function seedSubscription(outletId) {
  const features = ["POS Kasir", "QR Table", "Order Center", "Kitchen Display", "Inventory", "Reports", "Staff Role"];

  await prisma.subscription.upsert({
    where: { outletId },
    update: {
      currentPlan: Plan.POS_BASIC,
      status: SubscriptionStatus.ACTIVE,
      renewalDate: dateDaysFromNow(21),
      outletActiveCount: 1,
      addOns: [],
      features
    },
    create: {
      outletId,
      currentPlan: Plan.POS_BASIC,
      status: SubscriptionStatus.ACTIVE,
      renewalDate: dateDaysFromNow(21),
      outletActiveCount: 1,
      addOns: [],
      features
    }
  });
}

async function disableOldDemoSystemAdmin() {
  const oldAdmin = await prisma.user.findUnique({
    where: { email: "admin@outletmu.test" },
    select: { id: true }
  });

  if (!oldAdmin) return;

  await prisma.$transaction([
    prisma.outletMember.updateMany({
      where: { userId: oldAdmin.id },
      data: { isActive: false }
    }),
    prisma.user.update({
      where: { id: oldAdmin.id },
      data: {
        isActive: false,
        isSystemAdmin: false
      }
    })
  ]);
}

function optionsForProduct(categoryKey, name) {
  if (categoryKey === "kopiPanas") return drinkOptions("hot", { coffee: true, milk: /latte|cappuccino/i.test(name) });
  if (categoryKey === "kopiDingin") return drinkOptions("iced", { coffee: true, milk: /latte/i.test(name) });
  if (categoryKey === "signature") return drinkOptions("iced", { coffee: !/affogato/i.test(name), milk: true });
  if (categoryKey === "nonCoffee") return drinkOptions(/water/i.test(name) ? "none" : "iced", { milk: !/water/i.test(name) });
  if (categoryKey === "tea") return drinkOptions(/green tea/i.test(name) ? "hotIced" : "iced");
  if (categoryKey === "snack") return snackOptions(name);
  if (categoryKey === "riceBowl") return riceOptions(name);
  if (categoryKey === "dessert") return dessertOptions();
  if (categoryKey === "addon" && /ice cream/i.test(name)) return dessertOptions();
  return [];
}

function badgesForCategory(categoryKey) {
  if (categoryKey === "signature") return ["signature"];
  if (categoryKey === "riceBowl") return ["makanan"];
  if (categoryKey === "addon") return ["add-on"];
  return [];
}

function option(name, required, type, values, appliesWhen) {
  return { name, required, type, values, appliesWhen };
}

function drinkOptions(temperature, { coffee = false, milk = false } = {}) {
  if (temperature === "none") return [];
  const options = [temperatureOption(temperature)];
  if (milk) options.push(milkOption());
  options.push(sugarLevelOption());
  if (temperature !== "hot") options.push(iceLevelOption(temperature));
  if (coffee) options.push(coffeeAddOnsOption());
  return options;
}

function temperatureOption(temperature) {
  if (temperature === "hot") return option("Temperature", true, "SINGLE", [["Hot", 0]]);
  if (temperature === "iced") return option("Temperature", true, "SINGLE", [["Iced", 0]]);
  return option("Temperature", true, "SINGLE", [["Hot", 0], ["Iced", 0]]);
}

function sugarLevelOption() {
  return option("Sugar level", true, "SINGLE", [["Normal", 0], ["Less Sugar", 0], ["No Sugar", 0], ["Extra Sweet", 0]]);
}

function iceLevelOption(temperature) {
  return option(
    "Ice level",
    true,
    "SINGLE",
    [["Normal Ice", 0], ["Less Ice", 0], ["No Ice", 0]],
    temperature === "hotIced" ? { optionName: "Temperature", valueName: "Iced" } : undefined
  );
}

function milkOption() {
  return option("Milk option", true, "SINGLE", [["Fresh Milk", 0], ["Oat Milk", 6000], ["Soy Milk", 5000], ["Extra Milk", 4000]]);
}

function coffeeAddOnsOption() {
  return option("Coffee add-ons", false, "MULTIPLE", [["Extra Shot Espresso", 8000]]);
}

function snackOptions(name) {
  const options = [option("Sauce", false, "SINGLE", [["Tomato", 0], ["Chili", 0], ["Cheese Sauce", 5000]])];
  if (/wings|cireng/i.test(name)) options.push(option("Spice level", true, "SINGLE", [["Normal", 0], ["Spicy", 0], ["Extra Spicy", 0]]));
  if (/pisang|roti/i.test(name)) options.push(option("Topping", false, "MULTIPLE", [["Chocolate", 4000], ["Cheese", 5000], ["Palm Sugar", 3000]]));
  return options;
}

function riceOptions(name) {
  const options = [
    option("Rice", true, "SINGLE", [["Normal", 0], ["Less Rice", 0], ["Extra Rice", 5000]]),
    option("Egg", false, "SINGLE", [["No Egg", 0], ["Sunny Side Up", 6000], ["Scrambled Egg", 6000]])
  ];
  if (/blackpepper|mie/i.test(name)) options.push(option("Spice level", true, "SINGLE", [["Normal", 0], ["Spicy", 0], ["Extra Spicy", 0]]));
  return options;
}

function dessertOptions() {
  return [option("Topping", false, "MULTIPLE", [["Chocolate Sauce", 4000], ["Berry Sauce", 5000], ["Extra Ice Cream", 10000]])];
}

async function upsertProduct(outletId, categoryId, data) {
  const product = await prisma.product.upsert({
    where: { outletId_sku: { outletId, sku: data.sku } },
    update: {
      categoryId,
      name: data.name,
      description: data.description,
      price: data.price,
      cost: data.cost,
      image: data.image,
      badges: data.badges,
      availability: ProductAvailability.AVAILABLE,
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold,
      isActive: true
    },
    create: {
      outletId,
      categoryId,
      sku: data.sku,
      name: data.name,
      description: data.description,
      price: data.price,
      cost: data.cost,
      image: data.image,
      badges: data.badges,
      availability: ProductAvailability.AVAILABLE,
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold,
      isActive: true
    }
  });

  await prisma.productOption.deleteMany({ where: { productId: product.id } });

  const createdOptions = [];
  for (const [index, productOption] of (data.options ?? []).entries()) {
    const created = await prisma.productOption.create({
      data: {
        productId: product.id,
        name: productOption.name,
        required: productOption.required,
        type: ProductOptionType[productOption.type],
        sortOrder: index
      }
    });
    createdOptions.push({ ...productOption, id: created.id });

    for (const [valueIndex, [valueName, priceDelta]] of productOption.values.entries()) {
      await prisma.productOptionValue.create({
        data: {
          optionId: created.id,
          name: valueName,
          priceDelta,
          available: true,
          sortOrder: valueIndex
        }
      });
    }
  }

  for (const productOption of createdOptions) {
    if (!productOption.appliesWhen) continue;
    const parentOption = createdOptions.find((candidate) => candidate.name === productOption.appliesWhen.optionName);
    if (!parentOption) continue;
    const parentValue = await prisma.productOptionValue.findFirst({
      where: { optionId: parentOption.id, name: productOption.appliesWhen.valueName }
    });
    if (!parentValue) continue;

    await prisma.productOption.update({
      where: { id: productOption.id },
      data: {
        appliesWhenOptionId: parentOption.id,
        appliesWhenValueId: parentValue.id
      }
    });
  }

  return prisma.product.findUniqueOrThrow({
    where: { id: product.id }
  });
}

function dateDaysAgo(days, hour, minute) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function dateDaysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(0, 0, 0, 0);
  return date;
}

function roundUpTo(value, unit) {
  return Math.ceil(value / unit) * unit;
}

main()
  .catch((error) => {
    console.error("Seed failed.");
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
