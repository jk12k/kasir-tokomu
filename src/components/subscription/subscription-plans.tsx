import { ArrowUpRight, CalendarClock, Check, MessageCircle, PackageCheck, Store, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";

const whatsappUrl =
  "https://wa.me/6281291960227?text=Halo%20Outletmu%2C%20saya%20ingin%20konsultasi%20paket%20POSKASIR%20untuk%20outlet%20saya.";

const activeFeatures = [
  "POS Kasir",
  "QR Table",
  "Order Center",
  "Kitchen Display",
  "Inventory",
  "Reports",
  "Staff Role"
];

const activeAddOns: string[] = [];

const compactPlans = ["Starter", "POS Basic", "Pro Automation", "Business Custom", "Enterprise"];

export function SubscriptionPlans() {
  return (
    <div className="mx-auto w-full max-w-7xl">
      <PageHeader
        eyebrow="Status paket outlet"
        title="Subscription"
        description="Ringkasan paket POSKASIR yang sedang aktif untuk outlet ini. Perubahan paket bisa dibantu langsung oleh tim Outletmu tanpa mengganggu operasional."
        action={
          <a href={whatsappUrl} target="_blank" rel="noreferrer" className="block w-full sm:w-auto">
            <Button className="w-full sm:w-auto">
              <MessageCircle className="size-4" />
              Hubungi Outletmu
            </Button>
          </a>
        }
      />

      <section className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card className="min-w-0 overflow-hidden rounded-[30px] border-primary/15 shadow-soft">
          <CardContent className="p-0">
            <div className="bg-gradient-to-br from-primary via-primary to-primary/90 p-5 text-primary-foreground sm:p-6">
              <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-stretch lg:gap-6">
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <Badge className="bg-white/14 px-3 py-1 text-[11px] text-white shadow-none ring-1 ring-white/15">
                      Paket aktif outlet
                    </Badge>
                    <Badge className="inline-flex h-9 w-fit shrink-0 items-center gap-2 rounded-full bg-white px-3.5 text-primary shadow-sm ring-1 ring-white/70 lg:hidden">
                      <span className="size-2 rounded-full bg-success" />
                      Aktif
                    </Badge>
                  </div>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[1.7rem]">POS Basic</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/80">
                    Paket operasional inti untuk kasir, QR menu, order center, dapur, inventory,
                    dan laporan dasar outlet.
                  </p>
                </div>
                <div className="hidden min-w-0 flex-col gap-3 rounded-[22px] bg-white/10 p-4 ring-1 ring-white/15 lg:flex lg:w-[260px] xl:w-[300px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-primary-foreground/75">
                      Termasuk di paket
                    </span>
                    <Badge className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 text-xs text-primary shadow-sm">
                      <span className="size-1.5 rounded-full bg-success" />
                      Aktif
                    </Badge>
                  </div>
                  <ul className="flex min-w-0 flex-wrap gap-1.5">
                    {activeFeatures.slice(0, 6).map((feature) => (
                      <li
                        key={feature}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/15"
                      >
                        <Check className="size-3" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-4">
              <StatusTile icon={PackageCheck} label="Status langganan" value="Aktif" />
              <StatusTile icon={CalendarClock} label="Renewal" value="29 Mei 2026" />
              <StatusTile icon={Store} label="Outlet aktif" value="1 outlet" />
              <StatusTile icon={Wrench} label="Add-ons" value={`${activeAddOns.length} aktif`} />
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-[30px] shadow-soft lg:sticky lg:top-4">
          <CardHeader className="p-5 pb-3">
            <CardTitle>Kelola paket</CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              Upgrade, downgrade, add-ons, dan penyesuaian workflow akan dibantu tim Outletmu supaya tidak mengganggu operasional.
            </p>
          </CardHeader>
          <CardContent className="space-y-3 p-5 pt-0">
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="block">
              <Button className="h-11 w-full rounded-2xl">
                <ArrowUpRight className="size-4" />
                Upgrade / Ubah Paket
              </Button>
            </a>
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="block">
              <Button className="h-11 w-full rounded-2xl" variant="outline">
                <MessageCircle className="size-4" />
                Konsultasi via WhatsApp
              </Button>
            </a>
            <p className="rounded-[22px] border border-border/60 bg-secondary/45 p-4 text-sm leading-6 text-muted-foreground">
              Catatan: perubahan paket, domain, add-ons, dan kebutuhan operasional khusus akan dikonfirmasi dulu sebelum diterapkan.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-4 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card className="min-w-0 rounded-[30px] shadow-soft">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
            <CardTitle>Fitur aktif dalam paket ini</CardTitle>
            <p className="text-sm text-muted-foreground">Fitur yang bisa digunakan outlet saat ini.</p>
          </CardHeader>
          <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {activeFeatures.map((feature) => (
                <div key={feature} className="flex min-h-16 items-center gap-3 rounded-[22px] border border-border/70 bg-background/72 p-3.5 dark:border-white/10">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-success/10 text-success ring-1 ring-success/10">
                    <Check className="size-4" />
                  </span>
                  <span className="min-w-0 text-sm font-semibold leading-5">{feature}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-[30px] shadow-soft">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-3">
            <CardTitle>Add-ons aktif</CardTitle>
            <p className="text-sm text-muted-foreground">Tambahan layanan yang terpasang pada outlet ini.</p>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-2 sm:p-5 sm:pt-2">
            {activeAddOns.length ? (
              activeAddOns.map((addon) => (
                <div key={addon} className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/72 p-3 dark:border-white/10">
                  <span className="text-sm font-semibold">{addon}</span>
                  <Badge variant="success">Aktif</Badge>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-secondary/30 px-5 py-8 text-center text-sm leading-6 text-muted-foreground dark:border-white/10">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm ring-1 ring-primary/10">
                  <Wrench className="size-5" />
                </span>
                <p className="font-semibold text-foreground">Belum ada add-ons aktif</p>
                <p>Paket POS Basic berjalan tanpa layanan tambahan saat ini.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="mt-4 rounded-[30px] border border-border bg-card p-5 shadow-soft dark:border-white/10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">Pilihan paket lain</p>
            <h2 className="mt-1 text-xl font-semibold">Ringkasan paket Outletmu</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Detail harga lengkap dipisahkan ke halaman publik. Di dashboard ini owner cukup melihat status paket aktif.
            </p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Paket aktif outlet</p>
          </div>
          <div className="flex min-w-0 flex-wrap gap-2">
            {compactPlans.map((plan) => (
              <Badge key={plan} variant={plan === "POS Basic" ? "success" : "secondary"} className={plan === "POS Basic" ? "gap-2 ring-1 ring-success/15" : ""}>
                {plan === "POS Basic" ? <span className="size-1.5 rounded-full bg-success" /> : null}
                {plan}
              </Badge>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function StatusTile({
  icon: Icon,
  label,
  value
}: {
  icon: typeof PackageCheck;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-h-[88px] min-w-0 items-center gap-3 rounded-[22px] border border-border/70 bg-background/72 p-3.5 dark:border-white/10">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/10">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 break-words text-base font-semibold leading-tight">{value}</p>
      </div>
    </div>
  );
}
