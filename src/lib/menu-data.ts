import { mockOutlet } from "@/data/mock-outlet";
import { mockCategories, mockProducts } from "@/data/mock-products";
import { createMenuAccessToken } from "@/lib/menu-access-token";
import { prisma } from "@/lib/prisma";
import { serializeCategory, serializeOutlet, serializeProduct, serializeTable } from "@/lib/serializers";
import type { Category, Outlet, Product, Table } from "@/types/outletmu";

export type MenuData = {
  outlet: Outlet;
  table: Table;
  categories: Category[];
  products: Product[];
  menuAccessToken: string;
  menuAccessExpiresAt: string;
};

export async function getMenuData(outletSlug: string, tableToken?: string): Promise<MenuData | null> {
  if (!process.env.DATABASE_URL) {
    return getMockMenuData(outletSlug, tableToken);
  }

  try {
    const outlet = await prisma.outlet.findUnique({
      where: { slug: outletSlug },
      include: {
        categories: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" }
        },
        products: {
          where: {
            isActive: true,
            availability: { not: "HIDDEN" }
          },
          orderBy: [{ categoryId: "asc" }, { name: "asc" }],
          include: {
            options: {
              orderBy: { sortOrder: "asc" },
              include: { values: { orderBy: { sortOrder: "asc" } } }
            }
          }
        }
      }
    });

    if (!outlet || !tableToken) {
      return getMockMenuData(outletSlug, tableToken);
    }

    const table = await prisma.outletTable.findFirst({
      where: {
        outletId: outlet.id,
        token: tableToken,
        isActive: true
      }
    });

    if (!table) {
      return null;
    }

    const serializedTable = serializeTable(table) as Table;

    const serializedOutlet = serializeOutlet(outlet);
    const menuAccess = createMenuAccessToken({
      outletId: outlet.id,
      tableId: table.id,
      tableToken: table.token
    });

    return {
      outlet: {
        id: serializedOutlet.id,
        slug: serializedOutlet.slug,
        name: serializedOutlet.name,
        brandName: serializedOutlet.brandName,
        type: "cafe",
        address: serializedOutlet.address,
        city: serializedOutlet.city,
        phone: serializedOutlet.phone,
        plan: "business-custom",
        isOpen: serializedOutlet.isOpen,
        openHours: serializedOutlet.openHours,
        averagePrepTimeMinutes: serializedOutlet.averagePrepTimeMinutes,
        serviceChargePercent: serializedOutlet.serviceChargePercent,
        taxPercent: serializedOutlet.taxPercent,
        tables: [serializedTable]
      },
      table: serializedTable,
      categories: outlet.categories.map((category) => serializeCategory(category) as Category),
      products: outlet.products.map((product) => serializeProduct(product) as Product),
      menuAccessToken: menuAccess.token,
      menuAccessExpiresAt: menuAccess.expiresAt.toISOString()
    };
  } catch (error) {
    console.warn("Falling back to mock menu data:", error);
    return getMockMenuData(outletSlug, tableToken);
  }
}

function getMockMenuData(outletSlug: string, tableToken?: string): MenuData | null {
  if (outletSlug !== mockOutlet.slug) {
    return null;
  }

  const table = mockOutlet.tables.find((item) => item.token === tableToken && item.isActive);
  if (!table) {
    return null;
  }

  const menuAccess = createMenuAccessToken({
    outletId: mockOutlet.id,
    tableId: table.id,
    tableToken: table.token
  });

  return {
    outlet: mockOutlet,
    table,
    categories: mockCategories,
    products: hideProductCost(mockProducts),
    menuAccessToken: menuAccess.token,
    menuAccessExpiresAt: menuAccess.expiresAt.toISOString()
  };
}

function hideProductCost(products: Product[]): Product[] {
  return products.map((product) => {
    const productWithoutCost = { ...product };
    delete productWithoutCost.cost;
    return productWithoutCost;
  });
}
