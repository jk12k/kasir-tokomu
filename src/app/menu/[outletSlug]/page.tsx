import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { CustomerMenu } from "@/components/menu/customer-menu";
import { getMenuData } from "@/lib/menu-data";

type MenuPageProps = {
  params: Promise<{ outletSlug: string }>;
  searchParams: Promise<{ tableToken?: string | string[] }>;
};

export default async function MenuPage({ params, searchParams }: MenuPageProps) {
  const { outletSlug } = await params;
  const query = await searchParams;
  const tableToken = Array.isArray(query.tableToken) ? query.tableToken[0] : query.tableToken;
  const menuData = await getMenuData(outletSlug, tableToken);

  if (!menuData) {
    return (
      <main className="min-h-dvh bg-background px-5 py-8 text-foreground">
        <div className="mx-auto flex min-h-[80dvh] max-w-md flex-col justify-center">
          <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-soft">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-7" />
            </div>
            <h1 className="mt-5 text-2xl font-semibold">QR tidak valid</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Token meja tidak ditemukan, sudah tidak aktif, atau outlet tidak sesuai. Minta staf
              memindai ulang QR resmi POSKASIR.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 text-sm font-semibold transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" />
              Kembali ke dashboard demo
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <CustomerMenu
      outlet={menuData.outlet}
      table={menuData.table}
      categories={menuData.categories}
      products={menuData.products}
      menuAccessToken={menuData.menuAccessToken}
      menuAccessExpiresAt={menuData.menuAccessExpiresAt}
    />
  );
}
