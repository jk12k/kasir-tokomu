"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Clock, ClipboardCheck, RefreshCcw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PremiumInput, SegmentedChoice } from "@/components/ui/form";
import { DataTable, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";

const rangeOptions = [
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" }
];

type AttendanceRange = "today" | "7d" | "30d";
type AttendanceType = "CHECK_IN" | "CHECK_OUT";
type AttendanceStatus = "VALID" | "NEED_REVIEW" | "REJECTED";
type AttendanceSource = "WHATSAPP_OPENCLAW";

type AttendanceSummary = {
  total: number;
  checkIn: number;
  checkOut: number;
  needsReview: number;
};

type AttendanceLog = {
  id: string;
  staffId?: string | null;
  staffName: string;
  staffEmail?: string | null;
  staffRole?: string | null;
  type: AttendanceType;
  status: AttendanceStatus;
  source: AttendanceSource;
  messageTimestamp: string;
  recordedAt: string;
  note?: string | null;
  hasPhoto: boolean;
  whatsappPhone?: string | null;
};

type AttendanceResponse = {
  logs?: AttendanceLog[];
  summary?: AttendanceSummary;
  outletTimezone?: string;
  error?: string;
  message?: string;
};

const emptySummary: AttendanceSummary = {
  total: 0,
  checkIn: 0,
  checkOut: 0,
  needsReview: 0
};

export function AttendancePage() {
  const toast = useToast();
  const [range, setRange] = useState<AttendanceRange>("today");
  const [query, setQuery] = useState("");
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary>(emptySummary);
  const [outletTimezone, setOutletTimezone] = useState("Asia/Jakarta");
  const [loading, setLoading] = useState(true);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range });
      if (query.trim()) params.set("q", query.trim());
      const response = await fetch(`/api/staff/attendance?${params.toString()}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as AttendanceResponse;

      if (response.status === 401) {
        window.location.href = "/login?callbackUrl=/staff/attendance";
        return;
      }

      if (!response.ok || !Array.isArray(data.logs)) {
        toast.error("Absensi gagal dimuat", data.message ?? data.error ?? "Coba refresh halaman.");
        setLogs([]);
        setSummary(emptySummary);
        return;
      }

      setLogs(data.logs);
      setSummary(data.summary ?? buildSummary(data.logs));
      setOutletTimezone(data.outletTimezone ?? "Asia/Jakarta");
    } catch {
      toast.error("Absensi gagal dimuat", "API belum bisa diakses.");
      setLogs([]);
      setSummary(emptySummary);
    } finally {
      setLoading(false);
    }
  }, [query, range, toast]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadAttendance();
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [loadAttendance]);

  const activeFilterLabel = useMemo(
    () => rangeOptions.find((option) => option.value === range)?.label ?? "Hari ini",
    [range]
  );

  return (
    <>
      <PageHeader
        eyebrow="Staff attendance"
        title="Absensi Staff"
        description="Pantau absen masuk dan pulang staff dari WhatsApp OpenClaw."
        action={
          <Button variant="outline" onClick={loadAttendance} disabled={loading}>
            <RefreshCcw className={cn("size-4", loading ? "animate-spin" : "")} />
            Refresh
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Total absen" value={summary.total} icon={ClipboardCheck} />
        <SummaryCard title="Masuk" value={summary.checkIn} icon={CheckCircle2} tone="success" />
        <SummaryCard title="Pulang" value={summary.checkOut} icon={Clock} tone="secondary" />
        <SummaryCard title="Perlu review" value={summary.needsReview} icon={AlertTriangle} tone="warning" />
      </div>

      <Card className="border-border/80 shadow-soft">
        <CardContent className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,360px)_auto] lg:items-center">
          <SegmentedChoice value={range} options={rangeOptions} onChange={(value) => setRange(value as AttendanceRange)} />
          <label className="relative block" htmlFor="attendance-search">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <PremiumInput
              id="attendance-search"
              className="pl-10"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari staff, email, nomor WhatsApp..."
            />
          </label>
          <div className="flex min-h-11 items-center gap-2 rounded-2xl border border-border/70 bg-secondary/45 px-4 text-sm text-muted-foreground">
            <ClipboardCheck className="size-4 shrink-0 text-primary" />
            <span>
              <span className="font-semibold text-foreground">{logs.length}</span> tampil · {activeFilterLabel}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden border-border/80 shadow-soft">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-lg">Riwayat absensi</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Bukti foto disimpan internal, tanpa menampilkan path lokal.</p>
          </div>
          <Badge variant="outline">WhatsApp OpenClaw</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-4 sm:p-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-secondary" />
              ))}
            </div>
          ) : logs.length ? (
            <>
              <div className="space-y-3 p-3 md:hidden">
                {logs.map((log) => (
                  <AttendanceMobileCard key={log.id} log={log} timezone={outletTimezone} />
                ))}
              </div>
              <div className="hidden px-2 pb-2 pt-1 md:block">
                <DataTable className="min-w-[1040px]">
                  <THead className="bg-secondary/45 text-xs uppercase">
                    <TR>
                      <TH className="px-3 py-3">Staff</TH>
                      <TH className="px-3 py-3">Type</TH>
                      <TH className="px-3 py-3">Waktu</TH>
                      <TH className="px-3 py-3">Status</TH>
                      <TH className="px-3 py-3">Sumber WhatsApp OpenClaw</TH>
                      <TH className="px-3 py-3">Bukti Foto</TH>
                      <TH className="px-3 py-3">Catatan</TH>
                      <TH className="px-3 py-3 text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody className="divide-y divide-border/70">
                    {logs.map((log) => (
                      <TR key={log.id} className="transition-colors hover:bg-secondary/35">
                        <TD className="min-w-[190px] px-3 py-3">
                          <p className="font-semibold leading-5">{log.staffName}</p>
                          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                            {log.staffRole ?? "Staff"} · {log.staffEmail ?? "-"}
                          </p>
                        </TD>
                        <TD className="px-3 py-3">
                          <TypeBadge type={log.type} />
                        </TD>
                        <TD className="min-w-[170px] px-3 py-3 text-sm text-muted-foreground">
                          {formatDateTime(log.messageTimestamp, outletTimezone)}
                        </TD>
                        <TD className="px-3 py-3">
                          <StatusBadge status={log.status} />
                        </TD>
                        <TD className="px-3 py-3">
                          <SourceBadge />
                        </TD>
                        <TD className="px-3 py-3">
                          <PhotoBadge hasPhoto={log.hasPhoto} />
                        </TD>
                        <TD className="max-w-[220px] px-3 py-3 text-sm leading-6 text-muted-foreground">
                          {log.note ?? "-"}
                        </TD>
                        <TD className="px-3 py-3 text-right">
                          <ActionBadge status={log.status} />
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </DataTable>
              </div>
            </>
          ) : (
            <div className="p-4 sm:p-5">
              <div className="rounded-2xl border border-dashed border-border/70 bg-background/60 p-8 text-center">
                <p className="font-semibold">Belum ada absensi</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Kirim foto ke WhatsApp bot dengan caption: absen masuk atau absen pulang.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function AttendanceMobileCard({ log, timezone }: { log: AttendanceLog; timezone: string }) {
  return (
    <article className="rounded-2xl border border-border bg-background/72 p-3 shadow-soft dark:bg-background/34">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{log.staffName}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{formatDateTime(log.messageTimestamp, timezone)}</p>
        </div>
        <StatusBadge status={log.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <TypeBadge type={log.type} />
        <SourceBadge />
        <PhotoBadge hasPhoto={log.hasPhoto} />
      </div>
      <div className="mt-3 rounded-2xl bg-secondary/60 p-3 text-xs leading-5 text-muted-foreground">
        <p className="font-semibold text-foreground">Catatan</p>
        <p className="mt-1">{log.note ?? "-"}</p>
      </div>
      <div className="mt-3 flex justify-end">
        <ActionBadge status={log.status} />
      </div>
    </article>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  tone = "default"
}: {
  title: string;
  value: number;
  icon: typeof ClipboardCheck;
  tone?: "default" | "success" | "secondary" | "warning";
}) {
  const toneClass = {
    default: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    secondary: "bg-secondary text-secondary-foreground",
    warning: "bg-warning/15 text-amber-700 dark:text-amber-300"
  }[tone];

  return (
    <Card className="border-border/80 shadow-soft">
      <CardContent className="flex min-h-[104px] items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
        </div>
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl", toneClass)}>
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function TypeBadge({ type }: { type: AttendanceType }) {
  return <Badge variant={type === "CHECK_IN" ? "success" : "secondary"}>{type === "CHECK_IN" ? "Masuk" : "Pulang"}</Badge>;
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  if (status === "VALID") return <Badge variant="success">Valid</Badge>;
  if (status === "NEED_REVIEW") return <Badge variant="warning">Perlu review</Badge>;
  return <Badge variant="destructive">Rejected</Badge>;
}

function SourceBadge() {
  return <Badge variant="outline">WhatsApp OpenClaw</Badge>;
}

function PhotoBadge({ hasPhoto }: { hasPhoto: boolean }) {
  return (
    <Badge variant={hasPhoto ? "outline" : "secondary"} className="gap-1.5">
      <Camera className="size-3.5" />
      {hasPhoto ? "Foto tersimpan" : "Tanpa foto"}
    </Badge>
  );
}

function ActionBadge({ status }: { status: AttendanceStatus }) {
  if (status === "NEED_REVIEW") return <Badge variant="warning">Review manual</Badge>;
  if (status === "REJECTED") return <Badge variant="destructive">Ditolak</Badge>;
  return <Badge variant="secondary">Tercatat</Badge>;
}

function buildSummary(logs: AttendanceLog[]): AttendanceSummary {
  return logs.reduce(
    (current, log) => ({
      total: current.total + 1,
      checkIn: current.checkIn + (log.type === "CHECK_IN" ? 1 : 0),
      checkOut: current.checkOut + (log.type === "CHECK_OUT" ? 1 : 0),
      needsReview: current.needsReview + (log.status === "NEED_REVIEW" ? 1 : 0)
    }),
    emptySummary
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
