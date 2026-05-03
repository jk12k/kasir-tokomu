import { Check, MessageCircle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const whatsappUrl =
  "https://wa.me/6281291960227?text=Halo%20Outletmu%2C%20saya%20ingin%20konsultasi%20paket%20POSKASIR.";

const plans = [
  ["Starter", "Rp299.000/bulan", "Website menu digital, QR menu/order biasa, POS basic, laporan basic, dan stok/restock basic."],
  ["POS Basic", "Rp699.000/bulan", "QR Table/per meja, pesanan masuk dashboard kasir, manajemen produk, laporan harian, backup berkala."],
  ["Pro Automation", "Rp1.299.000/bulan", "Stok otomatis, laporan lengkap, role admin/kasir/owner, tanya omzet dan notifikasi stok via WhatsApp."],
  ["Business Custom", "Mulai Rp1.999.000/bulan", "Multi-outlet, QR Table advanced, Kitchen Display, laporan custom, custom domain, workflow custom."],
  ["Enterprise", "Konsultasi", "Dedicated/managed server, workflow custom, role detail, integrasi khusus, SLA dan onboarding khusus."]
];

export default function PublicPricingPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground">
      <section className="mx-auto max-w-6xl">
        <Badge>
          <Sparkles className="mr-1 size-3" />
          Gratis setup untuk 100 outlet pertama
        </Badge>
        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-tight lg:text-5xl">
              Paket POSKASIR untuk cafe, resto, minimarket, dan UMKM.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
              Halaman publik ringkas untuk calon pelanggan. Dashboard owner hanya menampilkan status paket aktif.
            </p>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <MessageCircle className="size-4" />
            WhatsApp 6281291960227
          </a>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-5">
          {plans.map(([name, price, description]) => (
            <article key={name} className="rounded-2xl border border-border bg-card p-5 shadow-soft dark:border-white/10">
              <h2 className="text-lg font-semibold">{name}</h2>
              <p className="mt-3 text-2xl font-semibold leading-tight">{price}</p>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">{description}</p>
              <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-success">
                <Check className="size-4" />
                Konsultasikan kebutuhan
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
