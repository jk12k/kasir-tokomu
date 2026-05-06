import { OrderStatus, PaymentStatus, Prisma, ProductAvailability, TransactionStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { getPaymentMethodLabel } from "../src/lib/payment-method-labels";

const DEFAULT_TIMEZONE = "Asia/Jakarta";
const DEFAULT_OUTLET_SLUG = "kopi-senja";
const DATA_EMPTY_MESSAGE = "Data outlet/transaksi belum tersedia.";

type Command =
  | "today"
  | "week"
  | "transactions-today"
  | "top-products"
  | "low-stock"
  | "stock"
  | "help";

type OutletContext = {
  id: string;
  slug: string;
  name: string;
  timezone: string;
};

type Range = {
  label: string;
  start: Date;
  end: Date;
};

type TopProduct = {
  productName: string;
  quantity: number;
  revenue: number;
};

const command = normalizeCommand(process.argv[2]);
const stockQuery = process.argv.slice(3).join(" ").trim();

main()
  .catch(() => {
    console.log(DATA_EMPTY_MESSAGE);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

async function main() {
  if (command === "help") {
    console.log(helpText());
    return;
  }

  const outlet = await getDefaultOutlet();
  if (!outlet) {
    console.log(DATA_EMPTY_MESSAGE);
    return;
  }

  switch (command) {
    case "today":
      console.log(await buildSummaryReport(outlet, getTodayRange(outlet.timezone), "Hari ini"));
      return;
    case "week":
      console.log(await buildSummaryReport(outlet, getCurrentWeekRange(outlet.timezone), "Minggu ini"));
      return;
    case "transactions-today":
      console.log(await buildTransactionsTodayReport(outlet));
      return;
    case "top-products":
      console.log(await buildTopProductsReport(outlet));
      return;
    case "low-stock":
      console.log(await buildLowStockReport(outlet));
      return;
    case "stock":
      console.log(await buildStockSearchReport(outlet, stockQuery));
      return;
    default:
      console.log(helpText());
  }
}

async function getDefaultOutlet(): Promise<OutletContext | null> {
  const preferred = await prisma.outlet.findUnique({
    where: { slug: DEFAULT_OUTLET_SLUG },
    select: { id: true, slug: true, name: true, timezone: true }
  });

  const outlet =
    preferred ??
    (await prisma.outlet.findFirst({
      where: { isOpen: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, name: true, timezone: true }
    })) ??
    (await prisma.outlet.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, name: true, timezone: true }
    }));

  if (!outlet) return null;

  return {
    ...outlet,
    timezone: normalizeTimezone(outlet.timezone)
  };
}

async function buildSummaryReport(outlet: OutletContext, range: Range, title: string) {
  const transactions = await prisma.transaction.findMany({
    where: paidSuccessTransactionWhere(outlet.id, range),
    include: {
      order: {
        include: {
          items: true
        }
      }
    },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }]
  });

  const revenue = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const average = transactions.length ? Math.round(revenue / transactions.length) : 0;
  const paymentBreakdown = summarizePaymentMethods(transactions);
  const topProducts = summarizeTopProducts(transactions).slice(0, 3);

  const lines = [
    `Laporan Outletmu — ${title}`,
    outlet.name,
    "",
    `Omzet: ${formatIdr(revenue)}`,
    `Transaksi sukses: ${transactions.length}`,
    `Rata-rata transaksi: ${formatIdr(average)}`
  ];

  if (paymentBreakdown.length) {
    lines.push("", "Metode pembayaran:");
    paymentBreakdown.forEach((item) => {
      lines.push(`- ${getPaymentMethodLabel(item.method)}: ${formatIdr(item.amount)} (${item.count})`);
    });
  }

  if (topProducts.length) {
    lines.push("", "Produk terlaris:");
    topProducts.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.productName} — ${item.quantity}`);
    });
  }

  lines.push("", `Periode: ${range.label}`);

  return lines.join("\n");
}

async function buildTransactionsTodayReport(outlet: OutletContext) {
  const range = getTodayRange(outlet.timezone);
  const transactions = await prisma.transaction.findMany({
    where: paidSuccessTransactionWhere(outlet.id, range),
    include: {
      order: {
        select: {
          code: true
        }
      }
    },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    take: 20
  });

  if (!transactions.length) {
    return [`Transaksi Outletmu — Hari ini`, outlet.name, "", "Belum ada transaksi sukses hari ini."].join("\n");
  }

  const lines = [`Transaksi Outletmu — Hari ini`, outlet.name, ""];
  transactions.forEach((transaction, index) => {
    const paidAt = transaction.paidAt ?? transaction.createdAt;
    lines.push(
      `${index + 1}. ${transaction.order.code} — ${formatOutletTime(paidAt, outlet.timezone)} — ${getPaymentMethodLabel(
        transaction.method
      )} — ${formatIdr(transaction.amount)}`
    );
  });

  return lines.join("\n");
}

async function buildTopProductsReport(outlet: OutletContext) {
  const range = getLastDaysRange(outlet.timezone, 7);
  const transactions = await prisma.transaction.findMany({
    where: paidSuccessTransactionWhere(outlet.id, range),
    include: {
      order: {
        include: {
          items: true
        }
      }
    }
  });
  const topProducts = summarizeTopProducts(transactions).slice(0, 10);

  if (!topProducts.length) {
    return [`Produk terlaris Outletmu`, outlet.name, "Periode: 7 hari terakhir", "", "Belum ada produk terjual pada periode ini."].join("\n");
  }

  const lines = [`Produk terlaris Outletmu`, outlet.name, "Periode: 7 hari terakhir", ""];
  topProducts.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.productName} — ${item.quantity} terjual — ${formatIdr(item.revenue)}`);
  });

  return lines.join("\n");
}

async function buildLowStockReport(outlet: OutletContext) {
  const products = await prisma.product.findMany({
    where: {
      outletId: outlet.id,
      isActive: true,
      availability: { not: ProductAvailability.HIDDEN }
    },
    select: {
      name: true,
      stock: true,
      lowStockThreshold: true,
      availability: true
    },
    orderBy: [{ stock: "asc" }, { name: "asc" }]
  });
  const lowStock = products.filter((product) => product.stock <= 0 || product.stock <= product.lowStockThreshold).slice(0, 15);

  if (!lowStock.length) return "Tidak ada stok menipis saat ini.";

  const lines = ["Stok menipis Outletmu", outlet.name, ""];
  lowStock.forEach((product, index) => {
    const status = product.availability === ProductAvailability.SOLD_OUT || product.stock <= 0 ? "habis" : `batas ${product.lowStockThreshold}`;
    lines.push(`${index + 1}. ${product.name} — stok ${product.stock} (${status})`);
  });

  return lines.join("\n");
}

async function buildStockSearchReport(outlet: OutletContext, query: string) {
  if (!query) {
    return ['Format: npm run outletmu:report -- stock "nama produk"', 'Contoh: npm run outletmu:report -- stock "kopi susu"'].join("\n");
  }

  const normalizedQuery = normalizeSearchText(query);
  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const products = await prisma.product.findMany({
    where: {
      outletId: outlet.id,
      isActive: true,
      availability: { not: ProductAvailability.HIDDEN },
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        ...tokens.map((token) => ({ name: { contains: token, mode: "insensitive" as const } }))
      ]
    },
    select: {
      name: true,
      stock: true,
      lowStockThreshold: true,
      availability: true
    },
    take: 20
  });

  const sorted = products
    .map((product) => ({ product, score: productSearchScore(product.name, normalizedQuery, tokens) }))
    .sort((first, second) => second.score - first.score || first.product.name.localeCompare(second.product.name, "id-ID"))
    .slice(0, 5);

  if (!sorted.length) {
    return [`Stok Outletmu`, outlet.name, "", `Produk "${query}" tidak ditemukan.`].join("\n");
  }

  const lines = ["Stok Outletmu", outlet.name, `Pencarian: ${query}`, ""];
  sorted.forEach(({ product }, index) => {
    const status = product.availability === ProductAvailability.SOLD_OUT ? "sold out" : product.stock <= product.lowStockThreshold ? "menipis" : "aman";
    lines.push(`${index + 1}. ${product.name} — stok ${product.stock} (${status})`);
  });

  return lines.join("\n");
}

function paidSuccessTransactionWhere(outletId: string, range: Pick<Range, "start" | "end">): Prisma.TransactionWhereInput {
  return {
    outletId,
    status: TransactionStatus.SUCCESS,
    voidedAt: null,
    order: {
      paymentStatus: PaymentStatus.PAID,
      status: { not: OrderStatus.CANCELLED }
    },
    OR: [
      { paidAt: { gte: range.start, lt: range.end } },
      { paidAt: null, createdAt: { gte: range.start, lt: range.end } }
    ]
  };
}

function summarizePaymentMethods(transactions: Array<{ method: string; amount: number }>) {
  const rows = new Map<string, { method: string; amount: number; count: number }>();

  transactions.forEach((transaction) => {
    const current = rows.get(transaction.method) ?? { method: transaction.method, amount: 0, count: 0 };
    current.amount += transaction.amount;
    current.count += 1;
    rows.set(transaction.method, current);
  });

  return [...rows.values()].sort((first, second) => second.amount - first.amount);
}

function summarizeTopProducts(
  transactions: Array<{
    order: {
      items: Array<{
        productName: string;
        quantity: number;
        totalPrice: number;
      }>;
    };
  }>
): TopProduct[] {
  const rows = new Map<string, TopProduct>();

  transactions.forEach((transaction) => {
    transaction.order.items.forEach((item) => {
      const current = rows.get(item.productName) ?? { productName: item.productName, quantity: 0, revenue: 0 };
      current.quantity += item.quantity;
      current.revenue += item.totalPrice * item.quantity;
      rows.set(item.productName, current);
    });
  });

  return [...rows.values()].sort((first, second) => second.quantity - first.quantity || second.revenue - first.revenue);
}

function getTodayRange(timezone: string): Range {
  const todayKey = getLocalDateKey(new Date(), timezone);
  return {
    label: formatDateKey(todayKey),
    start: localDateKeyToUtcStart(todayKey, timezone),
    end: localDateKeyToUtcStart(addDaysToDateKey(todayKey, 1), timezone)
  };
}

function getCurrentWeekRange(timezone: string): Range {
  const todayKey = getLocalDateKey(new Date(), timezone);
  const day = new Date(`${todayKey}T00:00:00.000Z`).getUTCDay();
  const mondayOffset = (day + 6) % 7;
  const startKey = addDaysToDateKey(todayKey, -mondayOffset);

  return {
    label: `${formatDateKey(startKey)} - ${formatDateKey(todayKey)}`,
    start: localDateKeyToUtcStart(startKey, timezone),
    end: localDateKeyToUtcStart(addDaysToDateKey(todayKey, 1), timezone)
  };
}

function getLastDaysRange(timezone: string, days: number): Range {
  const todayKey = getLocalDateKey(new Date(), timezone);
  const startKey = addDaysToDateKey(todayKey, -(days - 1));

  return {
    label: `${formatDateKey(startKey)} - ${formatDateKey(todayKey)}`,
    start: localDateKeyToUtcStart(startKey, timezone),
    end: localDateKeyToUtcStart(addDaysToDateKey(todayKey, 1), timezone)
  };
}

function getLocalDateKey(date: Date, timezone: string) {
  const parts = getLocalDateTimeParts(date, timezone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function localDateKeyToUtcStart(dateKey: string, timezone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return zonedDateTimeToUtc(year, month, day, 0, 0, 0, timezone);
}

function zonedDateTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, second: number, timezone: string) {
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  let result = new Date(targetUtcMs);

  for (let index = 0; index < 3; index += 1) {
    const parts = getLocalDateTimeParts(result, timezone);
    const asUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const diff = asUtcMs - targetUtcMs;
    if (diff === 0) break;
    result = new Date(result.getTime() - diff);
  }

  return result;
}

function getLocalDateTimeParts(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: normalizeTimezone(timezone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second)
  };
}

function addDaysToDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function formatOutletTime(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: normalizeTimezone(timezone),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function formatDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatIdr(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  })
    .format(value)
    .replace(/\s/g, "");
}

function normalizeTimezone(timezone?: string | null) {
  const value = timezone || DEFAULT_TIMEZONE;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function productSearchScore(productName: string, normalizedQuery: string, tokens: string[]) {
  const normalizedName = normalizeSearchText(productName);
  if (normalizedName === normalizedQuery) return 100;
  if (normalizedName.includes(normalizedQuery)) return 80;
  return tokens.reduce((score, token) => (normalizedName.includes(token) ? score + 10 : score), 0);
}

function normalizeCommand(value?: string): Command {
  const normalized = (value ?? "help").trim().toLowerCase();
  if (
    normalized === "today" ||
    normalized === "week" ||
    normalized === "transactions-today" ||
    normalized === "top-products" ||
    normalized === "low-stock" ||
    normalized === "stock" ||
    normalized === "help"
  ) {
    return normalized;
  }

  return "help";
}

function helpText() {
  return [
    "Outletmu POS Report",
    "",
    "Command tersedia:",
    "- today: laporan hari ini",
    "- week: laporan minggu ini",
    "- transactions-today: transaksi sukses hari ini",
    "- top-products: produk terlaris 7 hari terakhir",
    "- low-stock: stok menipis",
    '- stock "nama produk": cek stok produk',
    "- help: daftar command"
  ].join("\n");
}
