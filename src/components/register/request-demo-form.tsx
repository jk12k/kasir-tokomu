"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, MessageCircle, Send, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField, PremiumInput, PremiumSelect, PremiumTextarea } from "@/components/ui/form";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { AnimatedSection } from "@/components/ui/animated-section";

const packages = [
  { value: "starter", label: "Starter" },
  { value: "pos-basic", label: "POS Basic" },
  { value: "pro-automation", label: "Pro Automation" },
  { value: "business-custom", label: "Business Custom" },
  { value: "enterprise", label: "Enterprise" }
];

const businessTypes = [
  { value: "cafe", label: "Cafe" },
  { value: "restaurant", label: "Resto" },
  { value: "minimarket", label: "Minimarket" },
  { value: "umkm", label: "UMKM" }
];

const steps = [
  { title: "Data outlet", caption: "Nama dan tipe bisnis" },
  { title: "Kebutuhan", caption: "Paket dan prioritas" },
  { title: "Kontak", caption: "Owner dan follow-up" }
];

function normalizeWhatsapp(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("+")) return digits.slice(1);
  return digits;
}

export function RequestDemoForm() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    outletName: "",
    ownerName: "",
    whatsapp: "",
    email: "",
    businessType: "cafe",
    interestedPlan: "business-custom",
    notes: ""
  });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappNumber = useMemo(() => normalizeWhatsapp(form.whatsapp), [form.whatsapp]);
  const canContinue = [
    Boolean(form.outletName.trim() && form.businessType),
    Boolean(form.interestedPlan),
    Boolean(form.ownerName.trim() && whatsappNumber && form.email.trim())
  ][step];
  const canSubmit = Boolean(form.outletName.trim() && form.ownerName.trim() && whatsappNumber && form.email.trim());

  const whatsappUrl = useMemo(() => {
    const text = [
      "Halo Outletmu, saya mau request demo POSKASIR.",
      "",
      `Nama outlet: ${form.outletName.trim() || "-"}`,
      `Nama owner: ${form.ownerName.trim() || "-"}`,
      `WhatsApp: ${whatsappNumber || "-"}`,
      `Email: ${form.email.trim() || "-"}`,
      `Jenis bisnis: ${businessTypes.find((item) => item.value === form.businessType)?.label ?? form.businessType}`,
      `Paket diminati: ${packages.find((item) => item.value === form.interestedPlan)?.label ?? form.interestedPlan}`,
      `Catatan kebutuhan: ${form.notes.trim() || "-"}`
    ].join("\n");

    return `https://wa.me/6281291960227?text=${encodeURIComponent(text)}`;
  }, [form.businessType, form.email, form.interestedPlan, form.notes, form.outletName, form.ownerName, whatsappNumber]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (step < steps.length - 1) {
      if (canContinue) setStep((current) => current + 1);
      return;
    }

    if (!canSubmit) return;

    setSending(true);
    setSent(false);

    const payload = {
      ...form,
      whatsapp: whatsappNumber,
      createdAt: new Date().toISOString()
    };

    try {
      const existing = JSON.parse(localStorage.getItem("poskasir-demo-requests") ?? "[]") as unknown[];
      localStorage.setItem("poskasir-demo-requests", JSON.stringify([payload, ...existing].slice(0, 25)));
    } catch {
      // Local storage is only a demo convenience.
    }

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    setSending(false);
    setSent(true);
  };

  return (
    <main className="premium-page min-h-dvh overflow-x-hidden text-foreground">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Store className="size-4" />
          </span>
          POSKASIR
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle variant="ghost" size="iconSm" />
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-background px-3 text-sm font-semibold transition hover:bg-secondary"
          >
            Masuk
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
        <AnimatedSection className="premium-surface relative min-w-0 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[28px] p-5 sm:max-w-none sm:p-6">
          <div className="relative">
            <div data-animate-item className="inline-flex items-center gap-2 rounded-full border border-border bg-background/72 px-3 py-1 text-xs font-semibold text-muted-foreground">
              <ClipboardCheck className="size-3.5 text-primary" />
              Request demo
            </div>
            <h1 data-animate-item className="mt-5 break-words text-2xl font-semibold leading-tight sm:text-4xl">Minta demo Outletmu</h1>
            <p data-animate-item className="mt-4 max-w-[calc(100vw-5rem)] text-sm leading-7 text-muted-foreground sm:max-w-none">
              Ceritakan kebutuhan outlet Anda. Tim Outletmu akan bantu rekomendasikan paket dan alur POS yang paling sesuai.
            </p>

            <div data-animate-item className="mt-7 space-y-2.5">
              {steps.map((item, index) => (
                <div
                  key={item.title}
                  className={`premium-press flex items-center gap-3 rounded-2xl border p-2.5 ${
                    index === step
                      ? "border-primary/70 bg-primary/16"
                      : index < step
                        ? "border-success/45 bg-success/12"
                        : "border-border bg-background/64"
                  }`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                    {index < step ? <CheckCircle2 className="size-4 text-success" /> : index + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{item.title}</span>
                    <span className="hidden text-xs text-muted-foreground sm:block">{item.caption}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </AnimatedSection>

        <form onSubmit={handleSubmit} className="premium-elevated min-w-0 max-w-[calc(100vw-2rem)] rounded-[28px] p-5 sm:max-w-none sm:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-primary">{steps[step].title}</p>
              <h2 className="mt-1 text-2xl font-semibold">
                {step === 0 ? "Kenali outlet Anda" : step === 1 ? "Prioritas demo" : "Kontak follow-up"}
              </h2>
            </div>
            <span className="inline-flex h-8 w-fit items-center rounded-full bg-secondary px-3 text-xs font-semibold text-muted-foreground">
              Step {step + 1} dari {steps.length}
            </span>
          </div>

          <div className="mt-7">
            {step === 0 ? (
              <AnimatedSection key="demo-step-0" className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Nama outlet"
                  value={form.outletName}
                  onChange={(value) => setForm((current) => ({ ...current, outletName: value }))}
                  placeholder="Contoh: Kopi Senja"
                />
                <SelectField
                  label="Jenis bisnis"
                  value={form.businessType}
                  onChange={(value) => setForm((current) => ({ ...current, businessType: value }))}
                  options={businessTypes}
                />
              </AnimatedSection>
            ) : null}

            {step === 1 ? (
              <AnimatedSection key="demo-step-1" className="space-y-5">
                <SelectField
                  label="Paket diminati"
                  value={form.interestedPlan}
                  onChange={(value) => setForm((current) => ({ ...current, interestedPlan: value }))}
                  options={packages}
                />
                <FormField label="Catatan kebutuhan">
                  <PremiumTextarea
                    value={form.notes}
                    onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                    placeholder="Butuh QR meja, kasir, stok, laporan..."
                  />
                </FormField>
              </AnimatedSection>
            ) : null}

            {step === 2 ? (
              <AnimatedSection key="demo-step-2" className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Nama owner"
                  value={form.ownerName}
                  onChange={(value) => setForm((current) => ({ ...current, ownerName: value }))}
                  placeholder="Contoh: Dzaki"
                />
                <Field
                  label="WhatsApp"
                  value={form.whatsapp}
                  onChange={(value) => setForm((current) => ({ ...current, whatsapp: value }))}
                  placeholder="Contoh: 62812xxxx"
                  type="tel"
                />
                <Field
                  label="Email"
                  value={form.email}
                  onChange={(value) => setForm((current) => ({ ...current, email: value }))}
                  placeholder="owner@email.com"
                  type="email"
                  className="sm:col-span-2"
                />
              </AnimatedSection>
            ) : null}
          </div>

          {sent ? (
            <div className="mt-6 rounded-2xl border border-success/25 bg-success/10 p-4 text-sm font-semibold text-success">
              Request demo tersimpan. WhatsApp sudah dibuka untuk mengirim detailnya.
            </div>
          ) : null}

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="outline"
              onClick={() => (step > 0 ? setStep((current) => current - 1) : undefined)}
              disabled={step === 0}
              className="sm:min-w-32"
            >
              <ArrowLeft className="size-4" />
              Kembali
            </Button>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 text-sm font-semibold transition hover:bg-secondary"
              >
                <MessageCircle className="size-4" />
                Chat WhatsApp
              </a>
              <Button size="lg" type="submit" disabled={!canContinue || sending} className="sm:min-w-48">
                {step < steps.length - 1 ? (
                  <>
                    Lanjut
                    <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    {sending ? "Mengirim..." : "Kirim Request Demo"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  className
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  className?: string;
}) {
  return (
    <FormField label={label} className={className}>
      <PremiumInput
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </FormField>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <FormField label={label}>
      <PremiumSelect
        value={value}
        onChange={onChange}
        options={options}
      />
    </FormField>
  );
}
