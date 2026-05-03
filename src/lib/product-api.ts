import { ProductAvailability, ProductOptionType } from "@prisma/client";
import { enumValue, slugifyFilePart, stringValue } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";

export function normalizeInt(value: unknown, fallback: number) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
}

export function normalizeBadges(body: Record<string, unknown>) {
  const rawBadges = Array.isArray(body.badges) ? body.badges : [];
  const badges = rawBadges
    .map((badge) => stringValue(badge))
    .filter((badge) => ["best-seller", "new", "promo", "signature"].includes(badge));

  if (body.bestSeller === true) badges.push("best-seller");
  if (body.newBadge === true) badges.push("new");

  return Array.from(new Set(badges));
}

export function normalizeOptionPresets(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((option) => stringValue(option).toLowerCase())
    .filter((option) => ["temperature", "milk", "sugar", "ice", "addons"].includes(option));
}

export function normalizeSku(value: string) {
  const normalized = slugifyFilePart(value).replaceAll("-", "_").toUpperCase();
  return normalized || `SKU_${Date.now()}`;
}

export function normalizeAvailability(value: unknown, fallback: ProductAvailability) {
  return enumValue(value, ["AVAILABLE", "SOLD_OUT", "HIDDEN"] as const, fallback);
}

export async function syncOptionPresets(productId: string, optionPresets: string[]) {
  const existingOptions = await prisma.productOption.findMany({
    where: { productId },
    include: { values: true },
    orderBy: { sortOrder: "asc" }
  });
  const keptOptionIds: string[] = [];

  for (const [index, preset] of optionPresets.entries()) {
    const option = optionPresetMap[preset];
    if (!option) continue;

    const existing = findExistingOptionForPreset(existingOptions, preset, keptOptionIds);
    if (!existing) {
      const created = await prisma.productOption.create({
        data: {
          productId,
          name: option.name,
          required: option.required,
          type: option.type,
          sortOrder: index,
          values: {
            create: option.values.map(([name, priceDelta], valueIndex) => ({
              name,
              priceDelta,
              available: true,
              sortOrder: valueIndex
            }))
          }
        }
      });
      keptOptionIds.push(created.id);
      continue;
    }

    keptOptionIds.push(existing.id);
    await prisma.productOption.update({
      where: { id: existing.id },
      data: {
        name: option.name,
        required: option.required,
        type: option.type,
        sortOrder: index
      }
    });
    await syncOptionValues(existing, option.values);
  }

  await prisma.productOption.deleteMany({
    where: {
      productId,
      ...(keptOptionIds.length ? { id: { notIn: keptOptionIds } } : {})
    }
  });
}

export const replaceOptions = syncOptionPresets;

async function syncOptionValues(
  option: {
    id: string;
    values: Array<{ id: string; name: string }>;
  },
  values: Array<[string, number]>
) {
  const keptValueIds: string[] = [];

  for (const [sortOrder, [name, priceDelta]] of values.entries()) {
    const existingValue = option.values.find((value) => normalizeName(value.name) === normalizeName(name));

    if (!existingValue) {
      const created = await prisma.productOptionValue.create({
        data: {
          optionId: option.id,
          name,
          priceDelta,
          available: true,
          sortOrder
        }
      });
      keptValueIds.push(created.id);
      continue;
    }

    keptValueIds.push(existingValue.id);
    await prisma.productOptionValue.update({
      where: { id: existingValue.id },
      data: {
        name,
        priceDelta,
        available: true,
        sortOrder
      }
    });
  }

  await prisma.productOptionValue.deleteMany({
    where: {
      optionId: option.id,
      ...(keptValueIds.length ? { id: { notIn: keptValueIds } } : {})
    }
  });
}

function findExistingOptionForPreset(
  options: Array<{ id: string; name: string; values: Array<{ id: string; name: string }> }>,
  preset: string,
  usedIds: string[]
) {
  const candidates = [optionPresetMap[preset]?.name, ...(optionPresetAliases[preset] ?? [])]
    .filter(Boolean)
    .map((name) => normalizeName(name));

  return options.find((option) => !usedIds.includes(option.id) && candidates.includes(normalizeName(option.name)));
}

function normalizeName(value: string) {
  return value.trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, " ");
}

export async function findProductForResponse(id: string, outletId: string) {
  return prisma.product.findFirst({
    where: { id, outletId },
    include: {
      options: {
        orderBy: { sortOrder: "asc" },
        include: { values: { orderBy: { sortOrder: "asc" } } }
      }
    }
  });
}

const optionPresetMap: Record<
  string,
  {
    name: string;
    required: boolean;
    type: ProductOptionType;
    values: Array<[string, number]>;
  }
> = {
  temperature: {
    name: "Temperature",
    required: true,
    type: ProductOptionType.SINGLE,
    values: [["Hot", 0], ["Iced", 0]]
  },
  milk: {
    name: "Milk",
    required: false,
    type: ProductOptionType.SINGLE,
    values: [["Fresh Milk", 0], ["Oat Milk", 6000], ["Extra Milk", 4000], ["No Milk", 0]]
  },
  sugar: {
    name: "Sugar",
    required: false,
    type: ProductOptionType.SINGLE,
    values: [["Normal", 0], ["Less Sugar", 0], ["No Sugar", 0], ["Extra Sweet", 0]]
  },
  ice: {
    name: "Ice",
    required: false,
    type: ProductOptionType.SINGLE,
    values: [["Normal Ice", 0], ["Less Ice", 0], ["No Ice", 0]]
  },
  addons: {
    name: "Add-ons",
    required: false,
    type: ProductOptionType.MULTIPLE,
    values: [["Extra Shot", 5000], ["Caramel", 5000], ["Cream", 4000]]
  }
};

const optionPresetAliases: Record<string, string[]> = {
  milk: ["Milk option"],
  sugar: ["Sugar level"],
  ice: ["Ice level"]
};
