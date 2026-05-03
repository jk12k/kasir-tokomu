import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  ChefHat,
  LayoutDashboard,
  MessageCircle,
  QrCode,
  ShoppingCart,
  Sparkles,
  Store
} from "lucide-react";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { AnimatedSection } from "@/components/ui/animated-section";

const whatsappUrl =
  "https://wa.me/6281291960227?text=Halo%20Outletmu%2C%20saya%20ingin%20konsultasi%20POSKASIR%20untuk%20outlet%20saya.";

const features = [
  {
    title: "QR Order",
    description: "Pelanggan scan, pilih menu, lalu order masuk ke kasir.",
    icon: QrCode
  },
  {
    title: "POS Kasir",
    description: "Input walk-in dan takeaway tanpa mengganggu order QR.",
    icon: ShoppingCart
  },
  {
    title: "Kitchen Display",
    description: "Dapur melihat antrian, modifier, dan status pesanan.",
    icon: ChefHat
  },
  {
    title: "Reports",
    description: "Pantau omzet, tren harian, dan produk terlaris.",
    icon: BarChart3
  }
];

const orders = [
  { table: "Meja 03", name: "Raka", total: "Rp86.000", status: "Menunggu" },
  { table: "Meja 08", name: "Nadia", total: "Rp124.000", status: "Diproses" },
  { table: "Takeaway", name: "Dimas", total: "Rp42.000", status: "Siap" }
];

export function LandingPage() {
  return (
    <div className="premium-page min-h-dvh overflow-x-hidden text-foreground">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-border bg-card/86 text-foreground backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store className="size-4" />
            </span>
            <span>POSKASIR</span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-secondary">
              <ThemeToggle variant="ghost" size="iconSm" />
            </div>
            <Link
              href="/login"
              className="premium-press inline-flex h-9 items-center justify-center rounded-xl border border-border bg-background px-3 text-sm font-semibold transition hover:bg-secondary"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="hidden h-9 items-center justify-center rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:inline-flex"
            >
              Request demo
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative min-h-[86dvh] overflow-hidden text-foreground">
          <Image
            src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1800&q=82"
            alt="Outlet cafe dengan operasional kasir"
            fill
            priority
            sizes="100vw"
            className="object-cover contrast-[1.03] saturate-[1.06]"
          />
          <div className="premium-hero-scrim absolute inset-0" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0.02)_0%,hsl(var(--background)/0.24)_62%,hsl(var(--background))_100%)]" />

          <AnimatedSection className="relative mx-auto flex min-h-[86dvh] max-w-6xl flex-col justify-end px-4 pb-10 pt-24 sm:pb-14">
            <div className="min-w-0 max-w-[calc(100vw-2rem)] sm:max-w-3xl">
              <div data-animate-item className="inline-flex items-center gap-2 rounded-full border border-border bg-card/76 px-3 py-1 text-xs font-semibold text-muted-foreground backdrop-blur-md">
                <Sparkles className="size-3.5 text-primary" />
                Outletmu Business Custom
              </div>
              <h1 data-animate-item className="mt-5 max-w-[calc(100vw-2rem)] break-words text-3xl font-semibold leading-tight sm:max-w-4xl sm:text-6xl">
                POS + QR Order untuk outlet yang ingin operasional lebih rapi
              </h1>
              <p data-animate-item className="mt-5 max-w-[calc(100vw-2rem)] text-base leading-7 text-muted-foreground sm:max-w-2xl">
                Outletmu membantu cafe, resto, minimarket, dan UMKM menerima order, mengelola kasir,
                stok, dan laporan dalam satu sistem.
              </p>

              <div data-animate-item className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/menu/kopi-senja?tableToken=K7F9A2P9"
                  className="premium-press inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                >
                  Coba Demo Menu
                  <QrCode className="size-4" />
                </Link>
                <Link
                  href="/login"
                  className="premium-press inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card/76 px-5 text-sm font-semibold text-foreground backdrop-blur-md transition hover:bg-secondary"
                >
                  Masuk Dashboard
                  <LayoutDashboard className="size-4" />
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="premium-press inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background/48 px-5 text-sm font-semibold text-foreground backdrop-blur-md transition hover:bg-secondary"
                >
                  Konsultasi WhatsApp
                  <MessageCircle className="size-4" />
                </a>
              </div>
            </div>

            <div data-animate-item className="mt-10 grid max-w-[calc(100vw-2rem)] gap-3 sm:max-w-none sm:grid-cols-3">
              {[
                ["QR meja", "Token unik per meja"],
                ["Kasir", "Walk-in dan takeaway"],
                ["Laporan", "Omzet dan tren harian"]
              ].map(([label, value]) => (
                <div key={label} className="premium-glass premium-press rounded-xl p-4 hover:-translate-y-0.5 hover:border-primary/25">
                  <p className="text-sm font-semibold">{label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{value}</p>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </section>

        <section className="border-y border-border bg-card/72 px-4 py-12 dark:bg-card/52">
          <div className="mx-auto max-w-6xl">
            <AnimatedSection className="grid gap-4 md:grid-cols-4">
              {features.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} data-animate-item className="premium-press rounded-[24px] border border-border/80 bg-background p-5 shadow-soft hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-panel">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/10">
                      <Icon className="size-5 text-primary" />
                    </span>
                    <h2 className="mt-4 text-base font-semibold">{item.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
                  </article>
                );
              })}
            </AnimatedSection>
          </div>
        </section>

        <section className="px-4 py-14">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-sm font-semibold text-primary">Preview demo</p>
              <h2 className="mt-2 max-w-xl text-3xl font-semibold leading-tight">
                Menu pelanggan dan antrian kasir tetap sederhana.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
                Tampilan demo dibuat untuk memperlihatkan alur operasional: scan QR, pilih menu,
                order masuk, lalu diproses staff.
              </p>
              <Link
                href="/register"
                className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
              >
                Minta demo Outletmu
                <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-[0.82fr_1.18fr]">
              <div className="premium-press overflow-hidden rounded-[24px] border border-border bg-card shadow-soft hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-panel">
                <div className="relative aspect-[4/5]">
                  <Image
                    src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=82"
                    alt="Menu kopi untuk QR order"
                    fill
                    sizes="(min-width: 768px) 320px, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-4">
                  <p className="text-sm font-semibold">Menu QR</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Cari menu, pilih varian, lalu lanjut bayar.</p>
                </div>
              </div>

              <div className="rounded-[24px] border border-border bg-card p-4 shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Orders hari ini</p>
                    <p className="mt-1 text-xs text-muted-foreground">QR dan POS dalam satu antrian.</p>
                  </div>
                  <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                    Live demo
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {orders.map((order) => (
                    <div key={`${order.table}-${order.name}`} className="premium-press rounded-xl border border-border bg-background p-3 hover:-translate-y-0.5 hover:border-primary/20">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{order.table}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{order.name}</p>
                        </div>
                        <p className="text-sm font-semibold tabular-nums">{order.total}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                          {order.status}
                        </span>
                        <span className="text-xs text-muted-foreground">Kitchen ready</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 pb-14">
          <div className="premium-surface mx-auto flex max-w-6xl flex-col gap-4 rounded-[28px] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-lg font-semibold">Siap lihat flow Business Custom?</p>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                Kirim kebutuhan outlet, lalu tim Outletmu bantu rekomendasikan paket dan alur POS.
              </p>
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              Konsultasi WhatsApp
              <MessageCircle className="size-4" />
            </a>
          </div>
        </section>

        <footer className="border-t border-border px-4 py-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>Outletmu POSKASIR Demo</p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/login" className="hover:text-foreground">
                Masuk Dashboard
              </Link>
              <Link href="/register" className="hover:text-foreground">
                Request demo
              </Link>
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="hover:text-foreground">
                WhatsApp
              </a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
