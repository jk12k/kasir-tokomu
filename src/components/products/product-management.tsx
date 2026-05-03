"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type Dispatch,
  type DragEvent,
  type FormEvent,
  type ReactNode,
  type SetStateAction
} from "react";
import { Edit3, ImagePlus, MoreVertical, PackageOpen, Plus, Trash2, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, FormFooter, PremiumInput, PremiumSelect, PremiumTextarea, SearchInput, ToggleSwitch } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { ReauthDialog } from "@/components/ui/reauth-dialog";
import { DataTable, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/dashboard/page-header";
import { mockCategories, mockProducts } from "@/data/mock-products";
import { hasFreshReauth, withReauthHeader } from "@/lib/reauth-client";
import { formatCurrency } from "@/lib/utils";
import type { Category, Product } from "@/types/outletmu";

type ProductsResponse = {
  error?: string;
  categories?: Category[];
  products?: Product[];
};

type DashboardRole = "ADMIN" | "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN" | "STAFF";

type SessionResponse = {
  user?: { role?: DashboardRole };
};

type ProductForm = {
  name: string;
  categoryId: string;
  sku: string;
  price: string;
  cost: string;
  stock: string;
  lowStockThreshold: string;
  description: string;
  image: string;
  isActive: boolean;
  soldOut: boolean;
  bestSeller: boolean;
  newBadge: boolean;
  optionPresets: string[];
};

const defaultForm: ProductForm = {
  name: "",
  categoryId: "",
  sku: "",
  price: "",
  cost: "0",
  stock: "0",
  lowStockThreshold: "5",
  description: "",
  image: "",
  isActive: true,
  soldOut: false,
  bestSeller: false,
  newBadge: false,
  optionPresets: ["temperature", "sugar"]
};

const optionChoices = [
  ["temperature", "Temperature"],
  ["milk", "Milk"],
  ["sugar", "Sugar"],
  ["ice", "Ice"],
  ["addons", "Add-ons"]
] as const;

export function ProductManagement() {
  const toast = useToast();
  const [categories, setCategories] = useState<Category[]>(mockCategories);
  const [products, setProducts] = useState<Product[]>(mockProducts);
  const [source, setSource] = useState<"api" | "mock">("mock");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthAfter, setReauthAfter] = useState<(() => void) | null>(null);
  const [form, setForm] = useState<ProductForm>(defaultForm);
  const [role, setRole] = useState<DashboardRole | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as ProductsResponse;

      if (response.status === 401) {
        window.location.href = "/login?callbackUrl=/products";
        return;
      }

      if (!response.ok || !data.products || !data.categories) {
        setSource("mock");
        setProducts(mockProducts);
        setCategories(mockCategories);
        toast.error("Produk memakai data demo", data.error ?? "Database belum aktif.");
        return;
      }

      setSource("api");
      setProducts(data.products);
      setCategories(data.categories);
    } catch {
      setSource("mock");
      setProducts(mockProducts);
      setCategories(mockCategories);
      toast.error("Produk memakai data demo", "API belum bisa diakses atau database belum aktif.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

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

  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories]);
  const canManageCost = role === null || role === "ADMIN" || role === "OWNER" || role === "MANAGER";
  const priceNumber = Number(form.price);
  const costNumber = Number(form.cost);
  const showCostWarning =
    canManageCost &&
    Number.isFinite(priceNumber) &&
    Number.isFinite(costNumber) &&
    form.price.trim() !== "" &&
    form.cost.trim() !== "" &&
    priceNumber < costNumber;

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return products;
    return products.filter((product) =>
      [product.name, product.sku, product.description, categoryById.get(product.categoryId) ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(normalized)
    );
  }, [categoryById, products, query]);

  const openCreate = () => {
    setEditingProduct(null);
    setForm({ ...defaultForm, categoryId: categories[0]?.id ?? "" });
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      categoryId: product.categoryId,
      sku: product.sku,
      price: String(product.price),
      cost: String(product.cost ?? 0),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      description: product.description,
      image: product.image,
      isActive: product.isActive ?? true,
      soldOut: product.availability === "sold-out",
      bestSeller: product.badges.includes("best-seller"),
      newBadge: product.badges.includes("new"),
      optionPresets: inferOptionPresets(product)
    });
    setModalOpen(true);
  };

  const submitProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (source === "mock") {
      toast.error("Database belum aktif", "Tambah/edit produk butuh PostgreSQL dan session login.");
      return;
    }

    setSaving(true);
    const { cost, ...formWithoutCost } = form;
    const payload = {
      ...formWithoutCost,
      price: Number(form.price),
      ...(canManageCost ? { cost: Number(cost) } : {}),
      stock: Number(form.stock),
      lowStockThreshold: Number(form.lowStockThreshold),
      badges: [
        ...(form.bestSeller ? ["best-seller"] : []),
        ...(form.newBadge ? ["new"] : [])
      ]
    };

    try {
      const response = await fetch(editingProduct ? `/api/products/${editingProduct.id}` : "/api/products", {
        method: editingProduct ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        toast.error("Produk gagal disimpan", data.error ?? "Periksa input produk.");
        return;
      }

      toast.success(editingProduct ? "Produk diperbarui" : "Produk ditambahkan");
      setModalOpen(false);
      await loadProducts();
    } catch {
      toast.error("Produk gagal disimpan", "API belum bisa diakses.");
    } finally {
      setSaving(false);
    }
  };

  const patchProduct = async (product: Product, payload: Record<string, unknown>, successMessage: string) => {
    if (source === "mock") {
      toast.error("Database belum aktif", "Action produk butuh PostgreSQL dan session login.");
      return;
    }

    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        toast.error("Produk gagal diperbarui", data.error ?? "Coba lagi.");
        return;
      }

      toast.success(successMessage);
      await loadProducts();
    } catch {
      toast.error("Produk gagal diperbarui", "API belum bisa diakses.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteProduct) return;
    if (source === "mock") {
      toast.error("Database belum aktif", "Hapus produk butuh PostgreSQL dan session login.");
      return;
    }

    try {
      const response = await fetch(`/api/products/${deleteProduct.id}`, {
        method: "DELETE",
        headers: withReauthHeader()
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        toast.error("Produk gagal dihapus", data.error ?? "Coba lagi.");
        return;
      }

      toast.success("Produk dihapus");
      setDeleteProduct(null);
      await loadProducts();
    } catch {
      toast.error("Produk gagal dihapus", "API belum bisa diakses.");
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Menu management"
        title="Produk dan menu"
        description="Kelola produk, harga, stok, status jual, badge, dan modifier QR order."
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Tambah Produk
          </Button>
        }
      />

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Daftar produk</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {products.length} produk · mode {source === "api" ? "database" : "demo fallback"}
              </p>
            </div>
            <Badge variant={source === "api" ? "success" : "secondary"}>
              {source === "api" ? "API aktif" : "Demo"}
            </Badge>
          </div>
          <SearchInput
            className="max-w-xl"
            id="product-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari produk, kategori, atau SKU"
          />
        </CardHeader>
        <CardContent>
          {loading ? (
            <ProductSkeleton />
          ) : filteredProducts.length ? (
            <>
              <div className="space-y-3 md:hidden">
                {filteredProducts.map((product) => (
                  <ProductMobileCard
                    key={product.id}
                    product={product}
                    categoryName={categoryById.get(product.categoryId) ?? "Tanpa kategori"}
                    canManage
                    onEdit={() => openEdit(product)}
                    onToggleSoldOut={() => patchProduct(product, { soldOut: product.availability === "available" }, "Status sold out diperbarui")}
                    onToggleActive={() => patchProduct(product, { isActive: !(product.isActive ?? true) }, "Status aktif diperbarui")}
                    onDelete={() => requestReauth(() => setDeleteProduct(product))}
                  />
                ))}
              </div>

              <div className="hidden md:block">
                <DataTable>
                  <THead>
                    <TR>
                      <TH>Produk</TH>
                      <TH>Kategori</TH>
                      <TH>Harga</TH>
                      <TH>Stok</TH>
                      <TH>Status</TH>
                      <TH className="text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {filteredProducts.map((product) => (
                      <TR key={product.id}>
                        <TD>
                          <div className="flex items-center gap-3">
                            <div
                              className="size-12 shrink-0 rounded-xl bg-cover bg-center bg-muted"
                              style={{ backgroundImage: `url(${product.image || fallbackImage})` }}
                              aria-label={product.name}
                            />
                            <div className="min-w-0">
                              <p className="font-semibold">{product.name}</p>
                              <p className="text-xs text-muted-foreground">{product.sku}</p>
                            </div>
                          </div>
                        </TD>
                        <TD>{categoryById.get(product.categoryId) ?? "Tanpa kategori"}</TD>
                        <TD className="font-semibold tabular-nums">{formatCurrency(product.price)}</TD>
                        <TD className="tabular-nums">{product.stock}</TD>
                        <TD>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant={product.availability === "available" ? "success" : "destructive"}>
                              {product.availability === "available" ? "Tersedia" : "Sold out"}
                            </Badge>
                            {product.isActive === false ? <Badge variant="secondary">Nonaktif</Badge> : null}
                          </div>
                        </TD>
                        <TD>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => openEdit(product)}>
                              <Edit3 className="size-4" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => patchProduct(product, { soldOut: product.availability === "available" }, "Status sold out diperbarui")}
                            >
                              {product.availability === "available" ? "Sold out" : "Restock"}
                            </Button>
                            <details className="relative">
                              <summary
                                className="flex h-10 list-none items-center justify-center rounded-xl border border-border bg-background px-2.5 transition hover:bg-secondary dark:border-white/10"
                                aria-label={`Action lanjutan ${product.name}`}
                              >
                                <MoreVertical className="size-4" />
                              </summary>
                              <div className="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-2xl border border-border bg-popover p-1 text-sm shadow-panel dark:border-white/10">
                                <ProductDropdownButton
                                  onClick={() => patchProduct(product, { isActive: !(product.isActive ?? true) }, "Status aktif diperbarui")}
                                >
                                  {(product.isActive ?? true) ? "Nonaktifkan" : "Aktifkan"}
                                </ProductDropdownButton>
                                <ProductDropdownButton danger onClick={() => requestReauth(() => setDeleteProduct(product))} icon={<Trash2 className="size-4" />}>
                                  Hapus produk
                                </ProductDropdownButton>
                              </div>
                            </details>
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </DataTable>
              </div>
            </>
          ) : (
            <EmptyState title="Produk tidak ditemukan" description="Ubah pencarian atau tambahkan produk baru." />
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        title={editingProduct ? "Edit produk" : "Tambah produk"}
        description="Gunakan field terstruktur agar menu pelanggan dan POS tetap rapi."
        onClose={() => setModalOpen(false)}
        className="max-w-2xl"
      >
        <form className="grid gap-4 p-4 sm:p-5 md:grid-cols-2" onSubmit={submitProduct}>
          <Field label="Nama produk" value={form.name} onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
          <FormField label="Kategori">
            <PremiumSelect
              value={form.categoryId}
              onChange={(categoryId) => setForm((current) => ({ ...current, categoryId }))}
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
              placeholder="Pilih kategori"
            />
          </FormField>
          <Field label="SKU opsional" value={form.sku} onChange={(value) => setForm((current) => ({ ...current, sku: value }))} />
          <Field
            label="Harga dasar"
            type="number"
            value={form.price}
            onChange={(value) => setForm((current) => ({ ...current, price: value }))}
          />
          {canManageCost ? (
            <FormField
              label="HPP / Modal per item"
              helper="Dipakai untuk menghitung laba kotor. Tidak tampil ke kasir/pelanggan."
            >
              <PremiumInput
                type="number"
                min={0}
                value={form.cost}
                onChange={(event) => setForm((current) => ({ ...current, cost: event.target.value }))}
              />
              {showCostWarning ? (
                <p className="rounded-xl bg-warning/10 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-200">
                  Harga jual lebih kecil dari HPP. Produk tetap bisa disimpan, tetapi margin akan negatif.
                </p>
              ) : null}
            </FormField>
          ) : null}
          <Field
            label="Stok awal"
            type="number"
            value={form.stock}
            onChange={(value) => setForm((current) => ({ ...current, stock: value }))}
          />
          <Field
            label="Low stock threshold"
            type="number"
            value={form.lowStockThreshold}
            onChange={(value) => setForm((current) => ({ ...current, lowStockThreshold: value }))}
          />
          <ProductImageUpload
            value={form.image}
            onChange={(value) => setForm((current) => ({ ...current, image: value }))}
          />
          <FormField label="Deskripsi" helper="Tampil di menu pelanggan, jaga tetap singkat." className="md:col-span-2">
            <PremiumTextarea
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              placeholder="Deskripsi singkat yang tampil di menu pelanggan"
            />
          </FormField>
          <div className="grid gap-2 md:col-span-2 md:grid-cols-4">
            <ToggleSwitch label="Aktif" checked={form.isActive} onChange={(value) => setForm((current) => ({ ...current, isActive: value }))} />
            <ToggleSwitch label="Sold out" checked={form.soldOut} onChange={(value) => setForm((current) => ({ ...current, soldOut: value }))} />
            <ToggleSwitch label="Best seller" checked={form.bestSeller} onChange={(value) => setForm((current) => ({ ...current, bestSeller: value }))} />
            <ToggleSwitch label="New badge" checked={form.newBadge} onChange={(value) => setForm((current) => ({ ...current, newBadge: value }))} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <p className="text-sm font-medium">Options / modifiers sederhana</p>
            <div className="flex flex-wrap gap-2">
              {optionChoices.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`premium-press min-h-10 rounded-full border px-3 text-xs font-semibold transition ${
                    form.optionPresets.includes(value)
                      ? "-translate-y-0.5 border-primary bg-primary/10 text-primary shadow-soft"
                      : "border-border bg-background/72 text-muted-foreground hover:-translate-y-0.5 hover:bg-secondary hover:text-foreground"
                  }`}
                  onClick={() => toggleOption(value, setForm)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <FormFooter className="md:col-span-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : editingProduct ? "Simpan produk" : "Tambah produk"}
            </Button>
          </FormFooter>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteProduct)}
        title="Hapus produk?"
        description="Produk akan disembunyikan dari POS dan menu pelanggan. Data order lama tetap aman."
        onClose={() => setDeleteProduct(null)}
      >
        <div className="flex justify-end gap-2 p-5">
          <Button variant="outline" onClick={() => setDeleteProduct(null)}>
            Batal
          </Button>
          <Button variant="destructive" onClick={confirmDelete}>
            Hapus produk
          </Button>
        </div>
      </Modal>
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

function ProductMobileCard({
  product,
  categoryName,
  canManage,
  onEdit,
  onToggleSoldOut,
  onToggleActive,
  onDelete
}: {
  product: Product;
  categoryName: string;
  canManage: boolean;
  onEdit: () => void;
  onToggleSoldOut: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="rounded-2xl border border-border bg-background/62 p-3 shadow-soft dark:bg-background/34">
      <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
        <div
          className="size-16 rounded-xl bg-cover bg-center bg-muted"
          style={{ backgroundImage: `url(${product.image || fallbackImage})` }}
          aria-label={product.name}
        />
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{product.name}</h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{categoryName} · {product.sku}</p>
            </div>
            <Badge variant={product.availability === "available" ? "success" : "destructive"} className="shrink-0">
              {product.availability === "available" ? "Ready" : "Sold"}
            </Badge>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <MetricPill label="Harga" value={formatCurrency(product.price)} />
            <MetricPill label="Stok" value={`${product.stock}`} />
          </div>
        </div>
      </div>
      {canManage ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Edit3 className="size-4" />
            Edit
          </Button>
          <Button variant="outline" size="sm" onClick={onToggleSoldOut}>
            {product.availability === "available" ? "Sold out" : "Restock"}
          </Button>
          <Button variant="outline" size="sm" onClick={onToggleActive}>
            {(product.isActive ?? true) ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            <Trash2 className="size-4" />
            Hapus
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-secondary/70 px-3 py-2">
      <p className="text-[11px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  className
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  className?: string;
}) {
  return (
    <label className={`block space-y-2 ${className ?? ""}`}>
      <span className="text-sm font-medium">{label}</span>
      <PremiumInput type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ProductImageUpload({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const hasPreview = Boolean(value);
  const isUploadedDataUrl = value.startsWith("data:image/");

  const handleFile = (file?: File) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("File harus berupa gambar. Gunakan JPG, PNG, WebP, atau format image lain.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
        setError("");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragActive(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-3 md:col-span-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Foto produk</span>
        {hasPreview ? (
          <button
            type="button"
            className="text-xs font-semibold text-destructive transition hover:opacity-80"
            onClick={() => {
              onChange("");
              setError("");
            }}
          >
            Hapus foto
          </button>
        ) : null}
      </div>

      <label
        className={`group premium-press relative flex min-h-40 cursor-pointer overflow-hidden rounded-[24px] border border-dashed p-4 transition sm:min-h-48 dark:border-white/10 dark:bg-white/[0.03] ${
          dragActive ? "border-primary bg-primary/10 shadow-panel" : "border-border bg-secondary/45 hover:border-primary/50 hover:bg-secondary"
        }`}
        onDragEnter={() => setDragActive(true)}
        onDragLeave={() => setDragActive(false)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <input type="file" accept="image/*" className="sr-only" onChange={handleInput} />
        {hasPreview ? (
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${value})` }} />
        ) : null}
        <div
          className={`relative z-10 flex w-full flex-col items-center justify-center rounded-xl text-center transition ${
            hasPreview ? "bg-slate-950/48 p-4 text-white opacity-0 backdrop-blur-sm group-hover:opacity-100" : "text-muted-foreground"
          }`}
        >
          <span className={`flex size-12 items-center justify-center rounded-2xl ${hasPreview ? "bg-white/15" : "bg-background"}`}>
            {hasPreview ? <ImagePlus className="size-5" /> : <UploadCloud className="size-5 text-primary" />}
          </span>
          <p className={`mt-3 text-sm font-semibold ${hasPreview ? "text-white" : "text-foreground"}`}>
            {hasPreview ? "Klik atau drop untuk ganti foto" : "Drag & drop foto produk di sini atau klik untuk upload"}
          </p>
          <p className={`mt-1 text-xs leading-5 ${hasPreview ? "text-white/75" : "text-muted-foreground"}`}>
            Hanya file image. Preview akan tampil sebelum disimpan.
          </p>
        </div>
      </label>

      {error ? (
        <p className="rounded-2xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{error}</p>
      ) : null}

      <label className="block space-y-2">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Atau pakai URL gambar
        </span>
        <PremiumInput
          value={isUploadedDataUrl ? "" : value}
          onChange={(event) => {
            onChange(event.target.value);
            setError("");
          }}
          placeholder={isUploadedDataUrl ? "Foto upload lokal sudah dipilih" : "https://images.unsplash.com/..."}
        />
      </label>
    </div>
  );
}

function ProductSkeleton() {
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
    <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-6 text-center">
      <PackageOpen className="size-10 text-muted-foreground" />
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function ProductDropdownButton({
  children,
  onClick,
  icon,
  danger = false
}: {
  children: ReactNode;
  onClick: () => void;
  icon?: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold transition hover:bg-secondary ${
        danger ? "text-destructive" : ""
      }`}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

function inferOptionPresets(product: Product) {
  const names = new Set(product.options?.map((option) => normalizeOptionName(option.name)) ?? []);
  return optionChoices
    .filter(([value, label]) => {
      const aliases = [label, ...(optionPresetAliases[value] ?? [])].map(normalizeOptionName);
      return aliases.some((alias) => names.has(alias));
    })
    .map(([value]) => value);
}

const optionPresetAliases: Partial<Record<(typeof optionChoices)[number][0], string[]>> = {
  milk: ["Milk option"],
  sugar: ["Sugar level"],
  ice: ["Ice level"]
};

function normalizeOptionName(value: string) {
  return value.trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, " ");
}

function toggleOption(value: string, setForm: Dispatch<SetStateAction<ProductForm>>) {
  setForm((current) => ({
    ...current,
    optionPresets: current.optionPresets.includes(value)
      ? current.optionPresets.filter((item) => item !== value)
      : [...current.optionPresets, value]
  }));
}

const fallbackImage = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80";
