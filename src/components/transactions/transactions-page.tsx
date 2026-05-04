"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Ban, Eye, FileDown, Printer, RefreshCcw, Search, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField, PremiumInput, PremiumTextarea, SegmentedChoice } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { ReauthDialog } from "@/components/ui/reauth-dialog";
import { DataTable, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { hasFreshReauth, withReauthHeader } from "@/lib/reauth-client";
import { formatCurrency } from "@/lib/utils";
import type { Transaction } from "@/types/outletmu";

const rangeOptions = [
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" }
];

type TransactionsResponse = {
  transactions?: Transaction[];
  totalCount?: number;
  outletTimezone?: string;
  error?: string;
  message?: string;
};

type TransactionDetailResponse = {
  transaction?: Transaction;
  error?: string;
  message?: string;
};

type SessionResponse = {
  user?: { role?: string };
};

export function TransactionsPage() {
  const toast = useToast();
  const [range, setRange] = useState("today");
  const [query, setQuery] = useState("");
  const [committedQuery, setCommittedQuery] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [outletTimezone, setOutletTimezone] = useState("Asia/Jakarta");
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthAfter, setReauthAfter] = useState<(() => void) | null>(null);

  const canVoid = role === "ADMIN" || role === "OWNER" || role === "MANAGER";
  const canExport = canVoid;

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range, pageSize: "50" });
      if (committedQuery.trim()) params.set("q", committedQuery.trim());
      const response = await fetch(`/api/transactions?${params.toString()}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as TransactionsResponse;

      if (response.status === 401) {
        window.location.href = "/login?callbackUrl=/transactions";
        return;
      }

      if (!response.ok || !data.transactions) {
        toast.error("Transaksi gagal dimuat", data.message ?? data.error ?? "Coba refresh halaman.");
        setTransactions([]);
        setTotalCount(0);
        return;
      }

      setTransactions(data.transactions);
      setOutletTimezone(data.outletTimezone ?? "Asia/Jakarta");
      setTotalCount(data.totalCount ?? data.transactions.length);
    } catch {
      toast.error("Transaksi gagal dimuat", "API belum bisa diakses.");
    } finally {
      setLoading(false);
    }
  }, [committedQuery, range, toast]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((data) => {
        if (active) setRole(data.user?.role ?? null);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const paidTotal = useMemo(
    () => transactions.filter((transaction) => transaction.status === "success").reduce((sum, transaction) => sum + transaction.amount, 0),
    [transactions]
  );

  const openDetail = async (transaction: Transaction) => {
    setSelected(transaction);
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/transactions/${transaction.id}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as TransactionDetailResponse;
      if (!response.ok || !data.transaction) {
        toast.error("Detail transaksi gagal dimuat", data.message ?? data.error ?? "Coba ulang.");
        return;
      }
      setSelected(data.transaction);
    } catch {
      toast.error("Detail transaksi gagal dimuat", "API belum bisa diakses.");
    } finally {
      setDetailLoading(false);
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCommittedQuery(query.trim());
  };

  const submitVoid = async () => {
    if (!voidTarget || voiding) return;
    const reason = voidReason.trim();
    if (reason.length < 5) {
      toast.error("Alasan wajib diisi", "Minimal 5 karakter untuk void transaksi.");
      return;
    }

    setVoiding(true);
    try {
      const response = await fetch(`/api/transactions/${voidTarget.id}/void`, {
        method: "POST",
        headers: withReauthHeader({ "Content-Type": "application/json" }),
        body: JSON.stringify({ reason })
      });
      const data = (await response.json().catch(() => ({}))) as TransactionDetailResponse;

      if (!response.ok || !data.transaction) {
        toast.error("Void transaksi gagal", data.message ?? data.error ?? "Coba ulang.");
        return;
      }

      toast.success("Transaksi di-void", `${data.transaction.orderCode ?? data.transaction.transactionNumber} tidak lagi dihitung omzet.`);
      setVoidTarget(null);
      setVoidReason("");
      setSelected(data.transaction);
      await loadTransactions();
    } catch {
      toast.error("Void transaksi gagal", "API belum bisa diakses.");
    } finally {
      setVoiding(false);
    }
  };

  return (
    <>
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedChoice value={range} options={rangeOptions} onChange={setRange} />
            <form className="flex min-w-0 flex-col gap-2 sm:flex-row lg:w-[420px]" onSubmit={submitSearch}>
              <label className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <PremiumInput
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari nomor, customer, kasir"
                  className="pl-9"
                />
              </label>
              <Button type="submit" variant="outline">
                Cari
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">Total paid</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(paidTotal)}</p>
            </div>
            <div className="flex gap-2">
              {canExport ? (
                <a href={`/api/export/transactions?range=${encodeURIComponent(range)}`}>
                  <Button variant="outline" size="icon" aria-label="Export CSV transaksi">
                    <FileDown className="size-4" />
                  </Button>
                </a>
              ) : null}
              <Button variant="outline" size="icon" aria-label="Refresh transaksi" onClick={loadTransactions} disabled={loading}>
                <RefreshCcw className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <Card className="mt-4">
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Riwayat transaksi</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{totalCount} transaksi selesai untuk filter aktif.</p>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonRows />
          ) : transactions.length ? (
            <>
              <div className="space-y-3 md:hidden">
                {transactions.map((transaction) => (
                  <TransactionMobileCard
                    key={transaction.id}
                    transaction={transaction}
                    outletTimezone={outletTimezone}
                    canVoid={canVoid}
                    onDetail={() => openDetail(transaction)}
                    onVoid={() => {
                      requestReauth(() => {
                        setVoidTarget(transaction);
                        setVoidReason("");
                      });
                    }}
                  />
                ))}
              </div>

              <div className="hidden md:block">
                <DataTable>
                  <THead>
                    <TR>
                      <TH>Nomor</TH>
                      <TH>Waktu</TH>
                      <TH>Kasir</TH>
                      <TH>Metode</TH>
                      <TH>Status</TH>
                      <TH className="text-right">Total</TH>
                      <TH className="text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {transactions.map((transaction) => (
                      <TR key={transaction.id}>
                        <TD>
                          <p className="font-semibold">{transaction.transactionNumber ?? transaction.orderCode ?? transaction.id.slice(0, 8)}</p>
                          <p className="text-xs text-muted-foreground">{transaction.customerName ?? "Walk-in / POS"}</p>
                        </TD>
                        <TD className="text-sm">{formatDateTime(transaction.paidAt, outletTimezone)}</TD>
                        <TD>{transaction.cashierName ?? "System"}</TD>
                        <TD>
                          <Badge variant="outline">{transaction.method.toUpperCase()}</Badge>
                        </TD>
                        <TD>
                          <TransactionStatusBadge status={transaction.status} />
                        </TD>
                        <TD className="text-right font-semibold tabular-nums">{formatCurrency(transaction.amount)}</TD>
                        <TD>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="iconSm"
                              className="text-muted-foreground hover:text-foreground"
                              aria-label="Detail transaksi"
                              onClick={() => openDetail(transaction)}
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Link href={`/transactions/${transaction.id}/receipt`} aria-label="Print ulang struk">
                              <Button variant="ghost" size="iconSm" className="text-muted-foreground hover:text-foreground">
                                <Printer className="size-4" />
                              </Button>
                            </Link>
                            {canVoid && transaction.status === "success" ? (
                              <Button
                                variant="ghost"
                                size="iconSm"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                aria-label="Void transaksi"
                                onClick={() => {
                                  requestReauth(() => {
                                    setVoidTarget(transaction);
                                    setVoidReason("");
                                  });
                                }}
                              >
                                <Ban className="size-4" />
                              </Button>
                            ) : null}
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </DataTable>
              </div>
            </>
          ) : (
            <EmptyState title="Belum ada transaksi" description="Transaksi paid/final akan muncul di sini." />
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selected)}
        title="Detail transaksi"
        description={selected ? selected.transactionNumber ?? selected.orderCode : undefined}
        onClose={() => setSelected(null)}
        className="max-w-2xl"
      >
        {selected ? (
          <div className="space-y-4 p-4 sm:p-5">
            {detailLoading ? <div className="h-20 animate-pulse rounded-2xl bg-secondary" /> : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <Info label="Total" value={formatCurrency(selected.amount)} />
              <Info label="Metode" value={selected.method.toUpperCase()} />
              <Info label="Kasir" value={selected.cashierName ?? "System"} />
            </div>
            <div className="rounded-2xl border border-border bg-background/72 p-4">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <span className="text-sm font-semibold text-muted-foreground">Item</span>
                <span className="text-sm font-semibold text-muted-foreground">Subtotal</span>
              </div>
              <div className="divide-y divide-border">
                {(selected.order?.items ?? []).map((item) => (
                  <div key={item.id} className="flex justify-between gap-3 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block font-semibold">{item.quantity}x {item.productName}</span>
                      {item.modifiers.length ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.modifiers.map((modifier) => modifier.valueName).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatCurrency(item.totalPrice * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-2 rounded-2xl bg-secondary p-4 text-sm">
              <SummaryRow label="Subtotal" value={selected.subtotal ?? selected.order?.subtotal ?? 0} />
              <SummaryRow label="Service" value={selected.serviceCharge ?? selected.order?.serviceCharge ?? 0} />
              <SummaryRow label="Pajak" value={selected.tax ?? selected.order?.tax ?? 0} />
              <div className="flex justify-between border-t border-border pt-2 font-semibold">
                <span>Total</span>
                <span>{formatCurrency(selected.total ?? selected.order?.total ?? selected.amount)}</span>
              </div>
            </div>
            {selected.status === "refunded" ? (
              <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
                <p className="font-semibold">Transaksi sudah void/refund.</p>
                {selected.voidReason ? <p className="mt-1">{selected.voidReason}</p> : null}
              </div>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Link href={`/transactions/${selected.id}/receipt`}>
                <Button variant="outline" className="w-full sm:w-auto">
                  <Printer className="size-4" />
                  Print Ulang
                </Button>
              </Link>
              {canVoid && selected.status === "success" ? (
                <Button
                  variant="destructive"
                  onClick={() => {
                    requestReauth(() => {
                      setVoidTarget(selected);
                      setVoidReason("");
                    });
                  }}
                >
                  <XCircle className="size-4" />
                  Void Transaksi
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(voidTarget)}
        title="Void transaksi ini?"
        description="Transaksi akan ditandai refund/void, tidak dihitung laporan, dan stok item akan dikembalikan."
        confirmLabel="Void Transaksi"
        cancelLabel="Batal"
        variant="danger"
        isLoading={voiding}
        requireCheckbox
        checkboxLabel="Saya paham transaksi ini akan dibatalkan dan memengaruhi laporan."
        onCancel={() => {
          if (!voiding) {
            setVoidTarget(null);
            setVoidReason("");
          }
        }}
        onConfirm={submitVoid}
      >
        <div className="space-y-4">
          {voidTarget ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Info label="Nomor" value={voidTarget.transactionNumber ?? voidTarget.orderCode ?? voidTarget.id.slice(0, 8)} />
              <Info label="Total" value={formatCurrency(voidTarget.amount)} />
            </div>
          ) : null}
          <FormField label="Alasan void" helper="Wajib diisi untuk audit log.">
            <PremiumTextarea
              value={voidReason}
              onChange={(event) => setVoidReason(event.target.value)}
              placeholder="Contoh: salah input item / transaksi batal"
              className="min-h-24 bg-background"
            />
          </FormField>
        </div>
      </ConfirmDialog>
      <ReauthDialog
        open={reauthOpen}
        onCancel={() => {
          setReauthOpen(false);
          setReauthAfter(null);
        }}
        onVerified={() => {
          setReauthOpen(false);
          reauthAfter?.();
          setReauthAfter(null);
        }}
      />
    </>
  );

  function requestReauth(action: () => void) {
    if (hasFreshReauth()) {
      action();
      return;
    }
    setReauthAfter(() => action);
    setReauthOpen(true);
  }
}

function TransactionStatusBadge({ status }: { status: Transaction["status"] }) {
  if (status === "success") return <Badge variant="success">SUCCESS</Badge>;
  if (status === "refunded") return <Badge variant="destructive">REFUNDED</Badge>;
  if (status === "pending") return <Badge variant="warning">PENDING</Badge>;
  return <Badge variant="secondary">{status.toUpperCase()}</Badge>;
}

function TransactionMobileCard({
  transaction,
  outletTimezone,
  canVoid,
  onDetail,
  onVoid
}: {
  transaction: Transaction;
  outletTimezone: string;
  canVoid: boolean;
  onDetail: () => void;
  onVoid: () => void;
}) {
  return (
    <article className="rounded-2xl border border-border bg-background/62 p-3 shadow-soft dark:bg-background/34">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{transaction.transactionNumber ?? transaction.orderCode ?? transaction.id.slice(0, 8)}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{transaction.customerName ?? "Walk-in / POS"}</p>
        </div>
        <TransactionStatusBadge status={transaction.status} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Info label="Total" value={formatCurrency(transaction.amount)} />
        <Info label="Metode" value={transaction.method.toUpperCase()} />
        <Info label="Waktu" value={formatDateTime(transaction.paidAt, outletTimezone)} />
        <Info label="Kasir" value={transaction.cashierName ?? "System"} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={onDetail}>
          <Eye className="size-4" />
          Detail
        </Button>
        <Link href={`/transactions/${transaction.id}/receipt`} className="min-w-0">
          <Button variant="outline" size="sm" className="w-full">
            <Printer className="size-4" />
            Print
          </Button>
        </Link>
        {canVoid && transaction.status === "success" ? (
          <Button variant="destructive" size="sm" className="col-span-2" onClick={onVoid}>
            <Ban className="size-4" />
            Void Transaksi
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-background/72 p-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="text-foreground tabular-nums">{formatCurrency(value)}</span>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-2xl bg-secondary" />
      ))}
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-background/60 p-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function formatDateTime(value: string, timezone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
