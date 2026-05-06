"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock3, Coins, LogOut, Mail, Phone, ReceiptText, UserRound } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { getPaymentMethodLabel } from "@/lib/payment-method-labels";
import { formatCurrency } from "@/lib/utils";

type MemberProfile = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  balance: number;
};

type MemberTransaction = {
  id: string;
  transactionNumber: string;
  amount: number;
  method: string;
  status: string;
  paidAt: string;
  order?: {
    code: string;
    items?: Array<{
      id: string;
      productName: string;
      quantity: number;
      totalPrice: number;
    }>;
  };
};

type BalanceLedger = {
  id: string;
  type: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId?: string;
  note?: string;
  createdAt: string;
};

type MemberDashboardProps = {
  outlet: {
    id: string;
    slug: string;
    name: string;
  };
  table: {
    number: string;
    name: string;
  };
  member: MemberProfile;
  transactions: MemberTransaction[];
  ledger: BalanceLedger[];
  menuSessionExpiresAt: string;
};

const ledgerTypeLabels: Record<string, string> = {
  TOPUP: "Top up",
  PAYMENT: "Pembayaran",
  REFUND: "Refund",
  ADJUSTMENT: "Penyesuaian"
};

export function MemberDashboard({
  outlet,
  table,
  member,
  transactions,
  ledger,
  menuSessionExpiresAt
}: MemberDashboardProps) {
  const router = useRouter();
  const toast = useToast();
  const [topupOpen, setTopupOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuHref = `/menu/${encodeURIComponent(outlet.slug)}`;

  const logoutMember = async () => {
    setLoggingOut(true);

    try {
      await fetch("/api/menu/member/logout", { method: "POST" });
    } catch {
      // Logout member remains local if the network is temporarily unavailable.
    } finally {
      window.localStorage.removeItem(`poskasir-member:${outlet.id}`);
      toast.success("Berhasil keluar dari akun member.");
      router.push(menuHref);
      router.refresh();
    }
  };

  return (
    <main className="min-h-dvh bg-background px-3 py-4 text-foreground sm:px-5 sm:py-6">
      <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={menuHref}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 text-sm font-semibold transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-fit"
          >
            <ArrowLeft className="size-4" />
            Kembali ke menu
          </Link>
          <Button variant="outline" onClick={logoutMember} disabled={loggingOut}>
            <LogOut className="size-4" />
            {loggingOut ? "Keluar..." : "Logout member"}
          </Button>
        </div>

        <section className="overflow-hidden rounded-[28px] border border-border bg-card shadow-soft">
          <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[1fr_360px]">
            <div className="min-w-0">
              <Badge>Member {outlet.name}</Badge>
              <h1 className="mt-3 text-2xl font-semibold tracking-normal sm:text-4xl">Dashboard Member</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Saldo Member hanya untuk penggunaan internal di outlet ini. Guest checkout tetap tersedia dari menu QR.
              </p>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
                <InfoPill icon={UserRound} label="Nama" value={member.name} />
                <InfoPill icon={Mail} label="Email" value={member.email ?? "-"} />
                <InfoPill icon={Phone} label="Nomor HP" value={member.phone ?? "-"} />
              </div>
            </div>
            <div className="rounded-[24px] border border-primary/15 bg-primary/10 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-primary">Saldo Member</p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums tracking-normal">
                    {formatCurrency(member.balance)}
                  </p>
                </div>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Coins className="size-5" />
                </span>
              </div>
              <div className="mt-4 grid gap-2">
                <Button onClick={() => setTopupOpen(true)}>
                  <Coins className="size-4" />
                  Top Up Saldo
                </Button>
                <Link
                  href={menuHref}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 text-sm font-semibold transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Bayar dengan Saldo Member
                </Link>
              </div>
            </div>
          </div>
          <div className="border-t border-border bg-secondary/55 px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-6">
            {table.name} · Sesi menu aktif sampai {formatDateTime(menuSessionExpiresAt)}
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle>Riwayat Transaksi</CardTitle>
                <p className="text-sm text-muted-foreground">{transactions.length} transaksi terakhir</p>
              </div>
              <ReceiptText className="size-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {transactions.length ? (
                <div className="space-y-3">
                  {transactions.map((transaction) => (
                    <article key={transaction.id} className="rounded-2xl border border-border bg-background/64 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{transaction.transactionNumber}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(transaction.paidAt)}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(transaction.amount)}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge variant="success">{transaction.status}</Badge>
                        <Badge variant="outline">{getPaymentMethodLabel(transaction.method)}</Badge>
                      </div>
                      {transaction.order?.items?.length ? (
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                          {transaction.order.items
                            .slice(0, 3)
                            .map((item) => `${item.quantity}x ${item.productName}`)
                            .join(", ")}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState title="Belum ada transaksi member" description="Transaksi guest tetap bisa dilakukan dari menu QR." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle>Riwayat Saldo</CardTitle>
                <p className="text-sm text-muted-foreground">{ledger.length} mutasi terakhir</p>
              </div>
              <Clock3 className="size-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {ledger.length ? (
                <div className="space-y-3">
                  {ledger.map((entry) => (
                    <article key={entry.id} className="rounded-2xl border border-border bg-background/64 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{ledgerTypeLabels[entry.type] ?? entry.type}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(entry.createdAt)}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">{formatLedgerDelta(entry)}</p>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <BalancePill label="Sebelum" value={entry.balanceBefore} />
                        <BalancePill label="Sesudah" value={entry.balanceAfter} />
                      </div>
                      {entry.note ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{entry.note}</p> : null}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState title="Belum ada mutasi saldo" description="Mutasi akan muncul setelah kasir melakukan top up manual." />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={topupOpen}
        title="Top Up Saldo"
        description="Untuk MVP, minta kasir menambah Saldo Member dari dashboard staff."
        onClose={() => setTopupOpen(false)}
      >
        <div className="space-y-4 p-4 sm:p-5">
          <div className="rounded-2xl border border-border bg-secondary/70 p-4 text-sm leading-6 text-muted-foreground">
            Saldo hanya berlaku untuk penggunaan internal di outlet ini. Saldo tidak dapat dicairkan, tidak bisa dipakai lintas outlet, dan tidak bisa dipindahkan antar member.
          </div>
          <Button className="w-full" onClick={() => setTopupOpen(false)}>
            Mengerti
          </Button>
        </div>
      </Modal>
    </main>
  );
}

function InfoPill({
  icon: Icon,
  label,
  value
}: {
  icon: typeof UserRound;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-background/70 p-3">
      <Icon className="size-4 text-muted-foreground" />
      <p className="mt-2 text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold">{value}</p>
    </div>
  );
}

function BalancePill({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-secondary px-3 py-2">
      <span className="block text-muted-foreground">{label}</span>
      <span className="mt-0.5 block font-semibold tabular-nums">{formatCurrency(value)}</span>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-background/52 p-5 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatLedgerDelta(entry: BalanceLedger) {
  const delta = entry.balanceAfter - entry.balanceBefore;
  if (delta === 0) return formatCurrency(entry.amount);

  const prefix = delta > 0 ? "+" : "-";
  return `${prefix}${formatCurrency(Math.abs(delta))}`;
}
