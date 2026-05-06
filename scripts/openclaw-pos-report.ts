import { OrderStatus, PaymentStatus, Prisma, ProductAvailability, TransactionStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { getPaymentMethodLabel } from "../src/lib/payment-method-labels";

const DEFAULT_TIMEZONE = "Asia/Jakarta";
const DEFAULT_OUTLET_SLUG = "kopi-senja";
const DATA_EMPTY_MESSAGE = "Data outlet/transaksi belum tersedia.";
const UNSUPPORTED_COMMAND_MESSAGE = "Command report tidak tersedia. Gunakan: today, low-stock, top-products.";

type Command = "today" | "top-products" | "low-stock" | "unsupported";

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

main()
  .catch(() => {
    console.log(DATA_EMPTY_MESSAGE);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

async function main() {
  if (command === "unsupported") {
    console.log(UNSUPPORTED_COMMAND_MESSAGE);
    process.exitCode = 1;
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
    case "top-products":
      console.log(await buildTopProductsReport(outlet));
      return;
    case "low-stock":
      console.log(await buildLowStockReport(outlet));
      return;
    default:
      console.log(UNSUPPORTED_COMMAND_MESSAGE);
      process.exitCode = 1;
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

function normalizeCommand(value?: string): Command {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "today" || normalized === "top-products" || normalized === "low-stock") {
    return normalized;
  }

  return "unsupported";
}
