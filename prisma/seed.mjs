import { PrismaClient, ProductOptionType, Role, Plan, SubscriptionStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function tableToken() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ123456789";
  return Array.from({ length: 8 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
}

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const outlet = await prisma.outlet.upsert({
    where: { slug: "kopi-senja" },
    update: {
      name: "Kopi Senja Heritage",
      address: "Jl. Braga No. 27",
      city: "Bandung",
      whatsapp: "6281291960227",
      phone: "+62 812-8822-1001",
      coverUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=82",
      timezone: "Asia/Jakarta",
      taxRate: 10,
      serviceRate: 5,
      qrisEnabled: true,
      receiptPaperSize: "58mm",
      receiptAutoPrint: false
    },
    create: {
      slug: "kopi-senja",
      name: "Kopi Senja Heritage",
      brandName: "Outletmu",
      type: "cafe",
      address: "Jl. Braga No. 27",
      city: "Bandung",
      whatsapp: "6281291960227",
      phone: "+62 812-8822-1001",
      coverUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=82",
      timezone: "Asia/Jakarta",
      taxRate: 10,
      serviceRate: 5,
      qrisEnabled: true,
      receiptPaperSize: "58mm",
      receiptAutoPrint: false
    }
  });

  await disableDemoSystemAdmin();

  const users = [
    { email: "owner@outletmu.test", name: "Owner Kopi Senja", role: Role.OWNER, passwordHash, isSystemAdmin: false },
    { email: "kasir@outletmu.test", name: "Kasir Kopi Senja", role: Role.CASHIER, passwordHash, isSystemAdmin: false },
    { email: "kitchen@outletmu.test", name: "Kitchen Kopi Senja", role: Role.KITCHEN, passwordHash, isSystemAdmin: false }
  ];

  for (const user of users) {
    const createdUser = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        passwordHash: user.passwordHash,
        isActive: true,
        isSystemAdmin: user.isSystemAdmin
      },
      create: user
    });

    await prisma.outletMember.upsert({
      where: { outletId_userId: { outletId: outlet.id, userId: createdUser.id } },
      update: { role: user.role, isActive: true },
      create: { outletId: outlet.id, userId: createdUser.id, role: user.role }
    });
  }

  const tables = [
    { number: "01", name: "Meja 01 - Window Bar", area: "Indoor", capacity: 2, token: "K7F9A2P9" },
    { number: "02", name: "Meja 02 - Communal", area: "Indoor", capacity: 6, token: tableToken() },
    { number: "03", name: "Meja 03 - Terrace", area: "Outdoor", capacity: 4, token: tableToken() },
    { number: "04", name: "Meja 04 - Private", area: "Lantai 2", capacity: 4, token: tableToken() }
  ];

  for (const table of tables) {
    await prisma.outletTable.upsert({
      where: { outletId_number: { outletId: outlet.id, number: table.number } },
      update: table,
      create: { outletId: outlet.id, ...table }
    });
  }

  const categoryData = [
    ["cat-coffee-milk", "Coffee Milk", "coffee-milk", "Kopi susu signature dan espresso milk", 1],
    ["cat-black-coffee", "Black Coffee", "black-coffee", "Americano dan manual brew", 2],
    ["cat-tea", "Tea & Fresh", "tea-fresh", "Teh, mocktail, dan minuman segar", 3],
    ["cat-main", "Main Course", "main-course", "Menu makan siang dan malam", 4],
    ["cat-dessert", "Dessert", "dessert", "Pastry dan hidangan manis", 5]
  ];

  const categories = new Map();
  for (const [legacyId, name, slug, description, sortOrder] of categoryData) {
    const category = await prisma.category.upsert({
      where: { outletId_slug: { outletId: outlet.id, slug } },
      update: { name, description, sortOrder },
      create: { outletId: outlet.id, name, slug, description, sortOrder }
    });
    categories.set(legacyId, category);
  }

  await upsertProduct(outlet.id, categories.get("cat-coffee-milk").id, {
    sku: "COF-SGN-LAT",
    name: "Senja Signature Latte",
    description: "Espresso house blend, susu oat, gula aren smoked, dan foam tipis.",
    price: 38000,
    cost: 16500,
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
    badges: ["best-seller", "signature"],
    stock: 44,
    lowStockThreshold: 10,
    options: [
      option("Temperature", true, "SINGLE", [["Hot", 0], ["Iced", 0]]),
      option("Milk option", true, "SINGLE", [["Fresh Milk", 0], ["Oat Milk", 6000], ["No Milk", 0], ["Extra Milk", 4000]]),
      option("Sugar level", true, "SINGLE", [["Normal", 0], ["Less Sugar", 0], ["No Sugar", 0], ["Extra Sweet", 0]]),
      option("Ice level", true, "SINGLE", [["Normal Ice", 0], ["Less Ice", 0], ["No Ice", 0]], { optionName: "Temperature", valueName: "Iced" }),
      option("Add-ons", false, "MULTIPLE", [["Extra Shot", 5000], ["Caramel", 5000], ["Cream", 4000]])
    ]
  });

  await upsertProduct(outlet.id, categories.get("cat-black-coffee").id, {
    sku: "COF-ICE-AMR",
    name: "Iced Americano Reserve",
    description: "Double shot arabica puntang, mineral ice, finish clean dan bright.",
    price: 32000,
    cost: 12000,
    image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=80",
    badges: ["best-seller"],
    stock: 36,
    lowStockThreshold: 10,
    options: [
      option("Temperature", true, "SINGLE", [["Iced", 0]]),
      option("Sugar level", true, "SINGLE", [["Normal", 0], ["Less Sugar", 0], ["No Sugar", 0]]),
      option("Ice level", true, "SINGLE", [["Normal Ice", 0], ["Less Ice", 0], ["No Ice", 0]]),
      option("Add-ons", false, "MULTIPLE", [["Extra Shot", 5000]])
    ]
  });

  await upsertProduct(outlet.id, categories.get("cat-black-coffee").id, {
    sku: "COF-MNL-FLR",
    name: "Manual Brew Flores",
    description: "Single origin Flores Bajawa, notes cacao, orange peel, dan brown sugar.",
    price: 45000,
    cost: 21000,
    image: "https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=900&q=80",
    badges: ["new"],
    stock: 8,
    lowStockThreshold: 10,
    options: [option("Temperature", true, "SINGLE", [["Hot", 0]])]
  });

  await upsertProduct(outlet.id, categories.get("cat-tea").id, {
    sku: "TEA-LYC-EG",
    name: "Lychee Earl Grey",
    description: "Cold brew earl grey, puree leci, lemon, dan basil seed.",
    price: 35000,
    cost: 14500,
    image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80",
    badges: ["new"],
    stock: 28,
    lowStockThreshold: 10,
    options: [
      option("Temperature", true, "SINGLE", [["Iced", 0]]),
      option("Sugar level", true, "SINGLE", [["Normal", 0], ["Less Sugar", 0], ["No Sugar", 0]]),
      option("Ice level", true, "SINGLE", [["Normal Ice", 0], ["Less Ice", 0], ["No Ice", 0]])
    ]
  });

  await upsertProduct(outlet.id, categories.get("cat-main").id, {
    sku: "MAIN-TRF-CHK",
    name: "Truffle Chicken Rice Bowl",
    description: "Butter rice, ayam panggang, jamur tumis, telur onsen, dan truffle mayo.",
    price: 68000,
    cost: 33000,
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
    badges: ["best-seller"],
    stock: 19,
    lowStockThreshold: 7,
    options: [
      option("Spice level", true, "SINGLE", [["Normal", 0], ["Spicy", 0], ["Extra Spicy", 0]]),
      option("Rice", true, "SINGLE", [["Normal", 0], ["Less Rice", 0], ["Extra Rice", 5000]])
    ]
  });

  await prisma.subscription.upsert({
    where: { outletId: outlet.id },
    update: {
      currentPlan: Plan.BUSINESS_CUSTOM,
      status: SubscriptionStatus.ACTIVE,
      renewalDate: new Date("2026-05-29T00:00:00.000Z"),
      outletActiveCount: 1,
      addOns: ["Custom domain", "QR Table advanced", "Kitchen Display", "Custom workflow demo"],
      features: ["POS Kasir", "QR Table", "Order Center", "Kitchen Display", "Inventory", "Reports", "Staff Role", "Custom Workflow"]
    },
    create: {
      outletId: outlet.id,
      currentPlan: Plan.BUSINESS_CUSTOM,
      status: SubscriptionStatus.ACTIVE,
      renewalDate: new Date("2026-05-29T00:00:00.000Z"),
      outletActiveCount: 1,
      addOns: ["Custom domain", "QR Table advanced", "Kitchen Display", "Custom workflow demo"],
      features: ["POS Kasir", "QR Table", "Order Center", "Kitchen Display", "Inventory", "Reports", "Staff Role", "Custom Workflow"]
    }
  });

  console.log("Seed complete");
  console.log("owner@outletmu.test / Password123!");
  console.log("kasir@outletmu.test / Password123!");
  console.log("kitchen@outletmu.test / Password123!");
}

async function disableDemoSystemAdmin() {
  const demoAdmin = await prisma.user.findUnique({
    where: { email: "admin@outletmu.test" },
    select: { id: true }
  });

  if (!demoAdmin) return;

  await prisma.$transaction([
    prisma.outletMember.updateMany({
      where: { userId: demoAdmin.id },
      data: { isActive: false }
    }),
    prisma.user.update({
      where: { id: demoAdmin.id },
      data: {
        isActive: false,
        isSystemAdmin: false
      }
    })
  ]);

  console.log("Disabled demo system admin: admin@outletmu.test");
}

function option(name, required, type, values, appliesWhen) {
  return { name, required, type, values, appliesWhen };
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
      stock: data.stock,
      lowStockThreshold: data.lowStockThreshold,
      isActive: true
    }
  });

  await prisma.productOption.deleteMany({ where: { productId: product.id } });

  const createdOptions = [];
  for (const [index, productOption] of data.options.entries()) {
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
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
