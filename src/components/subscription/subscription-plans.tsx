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
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow="Status paket outlet"
        title="Subscription"
        description="Ringkasan paket POSKASIR yang sedang aktif untuk outlet ini. Perubahan paket bisa dibantu langsung oleh tim Outletmu."
        action={
          <a href={whatsappUrl} target="_blank" rel="noreferrer" className="block w-full sm:w-auto">
            <Button className="w-full sm:w-auto">
              <MessageCircle className="size-4" />
              Hubungi Outletmu
            </Button>
          </a>
        }
      />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden border-primary/25">
          <CardContent className="p-0">
            <div className="bg-primary p-5 text-primary-foreground sm:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <Badge className="bg-white/15 text-white shadow-none">Paket aktif outlet</Badge>
                  <h2 className="mt-4 text-2xl font-semibold sm:text-[1.7rem]">POS Basic</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-primary-foreground/78">
                    Paket operasional inti untuk kasir, QR menu, order center, dapur, inventory,
                    dan laporan dasar outlet.
                  </p>
                </div>
                <Badge className="w-fit bg-white text-primary shadow-none">Aktif</Badge>
              </div>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatusTile icon={PackageCheck} label="Status langganan" value="Aktif" />
              <StatusTile icon={CalendarClock} label="Renewal" value="29 Mei 2026" />
              <StatusTile icon={Store} label="Outlet aktif" value="1 outlet" />
              <StatusTile icon={Wrench} label="Add-ons" value={`${activeAddOns.length} aktif`} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kelola paket</CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              Upgrade, downgrade, add-ons, dan penyesuaian workflow akan dibantu tim Outletmu supaya tidak mengganggu operasional.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <a href={whatsappUrl} target="_blank" rel="noreferrer">
              <Button className="w-full">
                <MessageCircle className="size-4" />
                Hubungi Outletmu
              </Button>
            </a>
            <a href={whatsappUrl} target="_blank" rel="noreferrer">
              <Button className="w-full" variant="outline">
                <ArrowUpRight className="size-4" />
                Upgrade / Ubah Paket
              </Button>
            </a>
            <p className="rounded-2xl bg-secondary p-4 text-sm leading-6 text-muted-foreground">
              Catatan: perubahan paket, resource server, domain, dan add-ons aktif akan dikonfirmasi dulu sebelum diterapkan.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Fitur aktif dalam paket ini</CardTitle>
            <p className="text-sm text-muted-foreground">Fitur yang bisa digunakan outlet saat ini.</p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {activeFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-3 rounded-2xl border border-border bg-background p-4 dark:border-white/10">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-success/10 text-success">
                    <Check className="size-4" />
                  </span>
                  <span className="text-sm font-semibold">{feature}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add-ons aktif</CardTitle>
            <p className="text-sm text-muted-foreground">Tambahan layanan yang terpasang pada outlet ini.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeAddOns.length ? (
              activeAddOns.map((addon) => (
                <div key={addon} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4 dark:border-white/10">
                  <span className="text-sm font-semibold">{addon}</span>
                  <Badge variant="success">Aktif</Badge>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-background p-4 text-sm leading-6 text-muted-foreground dark:border-white/10">
                Belum ada add-ons aktif pada paket POS Basic.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-soft dark:border-white/10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">Pilihan paket lain</p>
            <h2 className="mt-1 text-xl font-semibold">Ringkasan paket Outletmu</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Detail harga lengkap dipisahkan ke halaman publik. Di dashboard ini owner cukup melihat status paket aktif.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {compactPlans.map((plan) => (
              <Badge key={plan} variant={plan === "POS Basic" ? "default" : "secondary"}>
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
    <div className="rounded-2xl border border-border bg-background p-3.5 dark:border-white/10">
      <span className="flex size-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
