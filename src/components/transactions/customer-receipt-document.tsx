"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Copy, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPaymentMethodLabel } from "@/lib/payment-method-labels";
import { formatCurrency } from "@/lib/utils";

export type CustomerReceiptOutlet = {
  slug: string;
  name: string;
  brandName?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  timezone?: string | null;
};

export type CustomerReceiptData = {
  receiptToken: string;
  transactionNumber: string;
  paidAt: string;
  method: string;
  customerName?: string | null;
  tableName?: string | null;
  subtotal: number;
  serviceCharge: number;
  tax: number;
  total: number;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    modifiers: Array<{
      id: string;
      optionName: string;
      valueName: string;
      priceDelta: number;
    }>;
  }>;
};

export function CustomerReceiptDocument({
  outlet,
  receipt
}: {
  outlet: CustomerReceiptOutlet;
  receipt: CustomerReceiptData;
}) {
  const [copied, setCopied] = useState(false);
  const customerLabel = receipt.tableName ?? receipt.customerName ?? "Customer";
  const backHref = `/menu/${encodeURIComponent(outlet.slug)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background px-3 py-4 text-foreground sm:px-5 sm:py-8">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .customer-receipt-print, .customer-receipt-print * { visibility: visible !important; }
          .customer-receipt-print {
            position: fixed;
            inset: 0 auto auto 0;
            width: 80mm;
            margin: 0;
            box-shadow: none !important;
            border: 0 !important;
          }
          .customer-receipt-toolbar { display: none !important; }
        }
      `}</style>

      <div className="mx-auto max-w-md space-y-4">
        <div className="customer-receipt-toolbar flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link href={backHref}>
            <Button variant="outline" className="w-full sm:w-auto">
              <ArrowLeft className="size-4" />
              Kembali ke menu
            </Button>
          </Link>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="outline" onClick={copyLink}>
              <Copy className="size-4" />
              {copied ? "Tersalin" : "Salin link"}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="size-4" />
              Cetak
            </Button>
          </div>
        </div>

        <section className="customer-receipt-print overflow-hidden rounded-[24px] border border-border bg-white p-5 font-mono text-slate-950 shadow-panel">
          <header className="border-b border-dashed border-slate-300 pb-4 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="size-6" />
            </div>
            <h1 className="text-base font-bold leading-tight">{outlet.name}</h1>
            <p className="mt-1 text-[11px] leading-4 text-slate-600">{[outlet.address, outlet.city].filter(Boolean).join(", ")}</p>
            <p className="text-[11px] leading-4 text-slate-600">{outlet.whatsapp ?? outlet.phone ?? ""}</p>
          </header>

          <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
            <ReceiptRow label="No" value={receipt.transactionNumber} />
            <ReceiptRow label="Waktu" value={formatReceiptDate(receipt.paidAt, outlet.timezone ?? undefined)} />
            <ReceiptRow label="Customer" value={customerLabel} />
            <ReceiptRow label="Bayar" value={getPaymentMethodLabel(receipt.method)} />
            <ReceiptRow label="Status" value="Lunas" />
          </div>

          <div className="border-b border-dashed border-slate-300 py-2">
            {receipt.items.map((item) => (
              <div key={item.id} className="py-1 text-[11px]">
                <p className="font-semibold leading-4">{item.productName}</p>
                {item.modifiers.length ? (
                  <div className="leading-4 text-slate-500">
                    {item.modifiers.map((modifier) => (
                      <p key={modifier.id}>
                        - {modifier.optionName}: {modifier.valueName}
                        {modifier.priceDelta > 0 ? ` (+${formatCurrency(modifier.priceDelta)})` : ""}
                      </p>
                    ))}
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <span>
                    {item.quantity} x {formatCurrency(item.unitPrice)}
                  </span>
                  <span className="font-semibold">{formatCurrency(item.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
            <ReceiptRow label="Subtotal" value={formatCurrency(receipt.subtotal)} />
            <ReceiptRow label="Service" value={formatCurrency(receipt.serviceCharge)} />
            <ReceiptRow label="Pajak" value={formatCurrency(receipt.tax)} />
            <div className="flex justify-between gap-3 pt-1 text-sm font-bold">
              <span>Total</span>
              <span>{formatCurrency(receipt.total)}</span>
            </div>
          </div>

          <footer className="pt-3 text-center text-[11px] leading-4 text-slate-600">
            <p className="font-semibold text-slate-800">Terima kasih sudah berbelanja</p>
            <p>Simpan struk ini sebagai bukti transaksi.</p>
            <p className="mt-2 font-semibold text-slate-800">Powered by Tokomu</p>
          </footer>
        </section>
      </div>
    </main>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function formatReceiptDate(value: string, timezone?: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
