"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Coins, Mail, Phone, Search, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, FormFooter, PremiumInput, PremiumTextarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { DataTable, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn, formatCurrency } from "@/lib/utils";

type CustomerMember = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  balance: number;
  orderCount?: number;
  ledgerCount?: number;
  createdAt?: string;
};

type MembersResponse = {
  error?: string;
  message?: string;
  members?: CustomerMember[];
  member?: CustomerMember;
};

export function MemberManagement() {
  const toast = useToast();
  const [members, setMembers] = useState<CustomerMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<CustomerMember | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");

  const loadMembers = useCallback(async () => {
    setLoading(true);

    try {
      const params = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
      const response = await fetch(`/api/members${params}`, { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as MembersResponse;

      if (response.status === 401) {
        window.location.href = "/login?callbackUrl=/members";
        return;
      }

      if (!response.ok || !Array.isArray(data.members)) {
        toast.error("Member gagal dimuat", data.error ?? data.message ?? "Database belum aktif.");
        setMembers([]);
        return;
      }

      setMembers(data.members);
    } catch {
      toast.error("Member gagal dimuat", "API belum bisa diakses.");
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, [query, toast]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadMembers();
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [loadMembers]);

  const totals = useMemo(
    () => ({
      memberCount: members.length,
      balanceTotal: members.reduce((sum, member) => sum + member.balance, 0),
      ledgerCount: members.reduce((sum, member) => sum + (member.ledgerCount ?? 0), 0)
    }),
    [members]
  );

  const openTopup = (member: CustomerMember) => {
    setSelectedMember(member);
    setAmountInput("");
    setNote("");
    setFormError("");
  };

  const submitTopup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMember || saving) return;

    const amount = parseRupiahInput(amountInput);
    const trimmedNote = note.trim();

    if (amount <= 0) {
      setFormError("Nominal top up wajib lebih dari Rp 0.");
      return;
    }

    if (trimmedNote.length < 3) {
      setFormError("Catatan top up wajib diisi.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const response = await fetch(`/api/members/${selectedMember.id}/topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note: trimmedNote })
      });
      const data = (await response.json().catch(() => ({}))) as MembersResponse;

      if (!response.ok || !data.member) {
        setFormError(data.error ?? data.message ?? "Top up saldo member belum bisa diproses.");
        return;
      }

      setMembers((current) =>
        current.map((member) => (member.id === data.member?.id ? { ...member, ...data.member } : member))
      );
      setSelectedMember(data.member);
      toast.success("Top up saldo berhasil", `${data.member.name}: ${formatCurrency(data.member.balance)}`);
      setSelectedMember(null);
    } catch {
      setFormError("Top up saldo member belum bisa diproses.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Customer member"
        title="Member"
        description="Kelola member pelanggan dan top up Saldo Member internal outlet. Pembayaran memakai saldo belum diaktifkan di MVP ini."
      />

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <Metric title="Member aktif" value={`${totals.memberCount}`} />
        <Metric title="Total Saldo Member" value={formatCurrency(totals.balanceTotal)} />
        <Metric title="Mutasi saldo" value={`${totals.ledgerCount}`} />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Daftar member</CardTitle>
            <p className="text-sm text-muted-foreground">Top up manual hanya untuk penggunaan internal outlet ini.</p>
          </div>
          <label className="relative block w-full sm:max-w-xs" htmlFor="member-search">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <PremiumInput
              id="member-search"
              className="pl-10"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, email, nomor HP..."
            />
          </label>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-secondary" />
              ))}
            </div>
          ) : members.length ? (
            <>
              <div className="space-y-3 md:hidden">
                {members.map((member) => (
                  <MemberMobileCard key={member.id} member={member} onTopup={() => openTopup(member)} />
                ))}
              </div>
              <div className="hidden md:block">
                <DataTable>
                  <THead>
                    <TR>
                      <TH>Member</TH>
                      <TH>Kontak</TH>
                      <TH>Order</TH>
                      <TH className="text-right">Saldo Member</TH>
                      <TH className="text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {members.map((member) => (
                      <TR key={member.id}>
                        <TD>
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                              <UserRound className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{member.name}</p>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">ID {member.id}</p>
                            </div>
                          </div>
                        </TD>
                        <TD>
                          <ContactLine icon={Mail} value={member.email ?? "-"} />
                          <ContactLine icon={Phone} value={member.phone ?? "-"} />
                        </TD>
                        <TD>{member.orderCount ?? 0}</TD>
                        <TD className="text-right font-semibold tabular-nums">{formatCurrency(member.balance)}</TD>
                        <TD>
                          <div className="flex justify-end">
                            <Button size="sm" onClick={() => openTopup(member)}>
                              <Coins className="size-4" />
                              Top Up
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </DataTable>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-background/52 p-6 text-center">
              <p className="font-semibold">Belum ada member</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Member akan muncul setelah pelanggan daftar atau masuk dari menu QR.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selectedMember)}
        title="Top Up Saldo Member"
        description={selectedMember ? `${selectedMember.name} · saldo sekarang ${formatCurrency(selectedMember.balance)}` : undefined}
        onClose={() => {
          if (!saving) setSelectedMember(null);
        }}
      >
        <form className="space-y-4 p-4 sm:p-5" onSubmit={submitTopup}>
          <FormField label="Nominal top up" helper="Masukkan nominal Rupiah integer, lebih dari Rp 0.">
            <PremiumInput
              value={amountInput}
              onChange={(event) => {
                setAmountInput(formatRupiahInput(parseRupiahInput(event.target.value)));
                if (formError) setFormError("");
              }}
              placeholder="Rp 0"
              inputMode="numeric"
            />
          </FormField>
          <FormField label="Catatan" helper="Contoh: Top up tunai di kasir.">
            <PremiumTextarea
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                if (formError) setFormError("");
              }}
              maxLength={240}
            />
          </FormField>
          {formError ? (
            <div className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
              {formError}
            </div>
          ) : null}
          <div className="rounded-2xl border border-border bg-secondary/70 p-3 text-xs leading-5 text-muted-foreground">
            Saldo hanya untuk penggunaan internal outlet ini. Transfer antar member, tarik tunai, dan saldo lintas outlet tidak tersedia.
          </div>
          <FormFooter>
            <Button variant="outline" onClick={() => setSelectedMember(null)} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              <Coins className="size-4" />
              {saving ? "Memproses..." : "Top Up Saldo"}
            </Button>
          </FormFooter>
        </form>
      </Modal>
    </>
  );
}

function MemberMobileCard({ member, onTopup }: { member: CustomerMember; onTopup: () => void }) {
  return (
    <article className="rounded-2xl border border-border bg-background/62 p-3 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{member.name}</h3>
          <p className="mt-1 truncate text-xs text-muted-foreground">{member.email ?? member.phone ?? "-"}</p>
        </div>
        <Badge variant="outline">{member.orderCount ?? 0} order</Badge>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Saldo Member</p>
          <p className="mt-0.5 font-semibold tabular-nums">{formatCurrency(member.balance)}</p>
        </div>
        <Button size="sm" onClick={onTopup}>
          <Coins className="size-4" />
          Top Up
        </Button>
      </div>
    </article>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <p className="text-sm font-semibold text-muted-foreground">{title}</p>
        <p className="mt-2 text-2xl font-semibold tracking-normal tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

function ContactLine({ icon: Icon, value }: { icon: typeof Mail; value: string }) {
  return (
    <p className={cn("flex max-w-xs items-center gap-2 text-sm", value === "-" ? "text-muted-foreground" : "")}>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{value}</span>
    </p>
  );
}

function parseRupiahInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function formatRupiahInput(value: number) {
  return value > 0 ? formatCurrency(value) : "";
}
