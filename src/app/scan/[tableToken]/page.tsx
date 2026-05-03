import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, LogIn, QrCode } from "lucide-react";
import { createMenuSessionForTableToken } from "@/lib/menu-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ScanPageProps = {
  params: Promise<{ tableToken: string }>;
};

export default async function ScanPage({ params }: ScanPageProps) {
  const { tableToken } = await params;
  const result = await createMenuSessionForTableToken(decodeURIComponent(tableToken));

  if (result.ok) {
    const query = new URLSearchParams({ session: result.token });
    redirect(`/menu/${encodeURIComponent(result.outletSlug)}?${query.toString()}`);
  }

  return (
    <main className="min-h-dvh bg-background px-5 py-8 text-foreground">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center">
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-soft">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-7" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold">QR tidak valid</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Sesi menu tidak valid. Silakan scan QR ulang.
          </p>
          <div className="mt-6 grid gap-2">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 text-sm font-semibold transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <QrCode className="size-4" />
              Instruksi scan QR
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogIn className="size-4" />
              Login staff
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
