"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, ClipboardCheck, RefreshCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SegmentedChoice } from "@/components/ui/form";
import { DataTable, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/dashboard/page-header";

const rangeOptions = [
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" }
];

type AttendanceRange = "today" | "7d" | "30d";
type AttendanceType = "CHECK_IN" | "CHECK_OUT";
type AttendanceStatus = "VALID" | "NEED_REVIEW" | "REJECTED";
type AttendanceSource = "WHATSAPP_OPENCLAW";

type AttendanceLog = {
  id: string;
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
  outletTimezone?: string;
  error?: string;
  message?: string;
};

export function AttendancePage() {
  const toast = useToast();
  const [range, setRange] = useState<AttendanceRange>("today");
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [outletTimezone, setOutletTimezone] = useState("Asia/Jakarta");
  const [loading, setLoading] = useState(true);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/staff/attendance?range=${encodeURIComponent(range)}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as AttendanceResponse;

      if (response.status === 401) {
        window.location.href = "/login?callbackUrl=/staff/attendance";
        return;
      }

      if (!response.ok || !Array.isArray(data.logs)) {
        toast.error("Absensi gagal dimuat", data.message ?? data.error ?? "Coba refresh halaman.");
        setLogs([]);
        return;
      }

      setLogs(data.logs);
      setOutletTimezone(data.outletTimezone ?? "Asia/Jakarta");
    } catch {
      toast.error("Absensi gagal dimuat", "API belum bisa diakses.");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [range, toast]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  return (
    <>
      <PageHeader
        eyebrow="Staff attendance"
        title="Absensi Staff"
        description="Pantau absensi masuk dan pulang yang dicatat dari foto WhatsApp OpenClaw. Bukti foto disimpan internal tanpa menampilkan path lokal."
        action={
          <Button variant="outline" onClick={loadAttendance} disabled={loading}>
            <RefreshCcw className="size-4" />
            Refresh
          </Button>
        }
      />

      <Card className="border-border/80 shadow-soft">
        <CardContent className="flex flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-center md:justify-between">
          <SegmentedChoice value={range} options={rangeOptions} onChange={(value) => setRange(value as AttendanceRange)} className="shrink-0" />
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-secondary/45 px-4 py-3 text-sm text-muted-foreground">
            <ClipboardCheck className="size-4 shrink-0 text-primary" />
            <span>
              <span className="font-semibold text-foreground">{logs.length}</span> catatan tampil
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden border-border/80 shadow-soft">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-lg">Riwayat absensi</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Data dari WhatsApp OpenClaw untuk filter aktif.</p>
          </div>
          <Badge variant="outline">{logs.length} tampil</Badge>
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
                <DataTable className="min-w-[860px]">
                  <THead className="bg-secondary/45 text-[11px] uppercase tracking-[0.08em]">
                    <TR>
                      <TH className="px-3 py-3">Nama staff</TH>
                      <TH className="px-3 py-3">Type</TH>
                      <TH className="px-3 py-3">Waktu</TH>
                      <TH className="px-3 py-3">Status</TH>
                      <TH className="px-3 py-3">Sumber WhatsApp</TH>
                      <TH className="px-3 py-3">Bukti foto</TH>
                    </TR>
                  </THead>
                  <TBody className="divide-y divide-border/70">
                    {logs.map((log) => (
                      <TR key={log.id} className="transition-colors hover:bg-secondary/35">
                        <TD className="min-w-[180px] px-3 py-3">
                          <p className="font-semibold leading-5">{log.staffName}</p>
                          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{log.staffRole ?? "Staff"} · {log.staffEmail ?? "-"}</p>
                        </TD>
                        <TD className="px-3 py-3">
                          <TypeBadge type={log.type} />
                        </TD>
                        <TD className="min-w-[170px] px-3 py-3 text-sm text-muted-foreground">{formatDateTime(log.messageTimestamp, outletTimezone)}</TD>
                        <TD className="px-3 py-3">
                          <StatusBadge status={log.status} />
                        </TD>
                        <TD className="px-3 py-3">
                          <SourceBadge />
                        </TD>
                        <TD className="px-3 py-3">
                          <PhotoBadge hasPhoto={log.hasPhoto} />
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
                <p className="mt-1 text-sm text-muted-foreground">Catatan foto WhatsApp akan tampil setelah staff mengirim absen masuk atau pulang.</p>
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
      {log.note ? <p className="mt-3 rounded-2xl bg-secondary/60 p-3 text-xs leading-5 text-muted-foreground">{log.note}</p> : null}
    </article>
  );
}

function TypeBadge({ type }: { type: AttendanceType }) {
  return <Badge variant={type === "CHECK_IN" ? "success" : "secondary"}>{type === "CHECK_IN" ? "Masuk" : "Pulang"}</Badge>;
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  if (status === "VALID") return <Badge variant="success">Valid</Badge>;
  if (status === "NEED_REVIEW") return <Badge variant="warning">Need review</Badge>;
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

function formatDateTime(value: string, timezone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
