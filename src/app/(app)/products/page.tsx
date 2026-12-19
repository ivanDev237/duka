"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useSession } from "@/components/session-provider";
import { apiFetch, ApiError, patchJson, postJson } from "@/lib/client/api";
import { formatMoney, toMajor } from "@/lib/domain/money";
import type { Product } from "@/lib/types";

type ProductsPayload = { products: Product[]; currency: string };

type ProductFormValues = {
  name: string;
  sku: string;
  price: string;
  lowStockThreshold: string;
  stockQty: string;
  active: boolean;
};

function emptyForm(): ProductFormValues {
  return {
    name: "",
    sku: "",
    price: "",
    lowStockThreshold: "5",
    stockQty: "0",
    active: true,
  };
}

function ProductFormModal({
  open,
  product,
  currency,
  onClose,
}: {
  open: boolean;
  product: Product | null;
  currency: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const exponent = currency === "KMF" ? 0 : 2;
  const [form, setForm] = useState<ProductFormValues>(() =>
    product
      ? {
          name: product.name,
          sku: product.sku,
          price: String(toMajor(product.priceMinor, currency)),
          lowStockThreshold: String(product.lowStockThreshold),
          stockQty: String(product.stockQty),
          active: product.active,
        }
      : emptyForm(),
  );
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const price = Number(form.price.replace(",", "."));
      if (!Number.isFinite(price) || price < 0) {
        throw new Error("Prix invalide.");
      }
      const threshold = Number(form.lowStockThreshold);
      if (!Number.isInteger(threshold) || threshold < 0) {
        throw new Error("Seuil d'alerte invalide.");
      }

      if (product) {
        return patchJson(`/products/${product.id}`, {
          name: form.name,
          sku: form.sku,
          price,
          lowStockThreshold: threshold,
          active: form.active,
        });
      }

      const stockQty = Number(form.stockQty);
      if (!Number.isInteger(stockQty) || stockQty < 0) {
        throw new Error("Stock initial invalide.");
      }

      return postJson("/products", {
        name: form.name,
        sku: form.sku,
        price,
        lowStockThreshold: threshold,
        stockQty,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (caught) => {
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "Erreur inattendue.",
      );
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    mutation.mutate();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? "Modifier le produit" : "Nouveau produit"}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="product-name">Nom du produit</Label>
          <Input
            id="product-name"
            value={form.name}
            onChange={(event) =>
              setForm((f) => ({ ...f, name: event.target.value }))
            }
            placeholder="Riz parfumé 5 kg"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="product-sku">SKU</Label>
            <Input
              id="product-sku"
              value={form.sku}
              onChange={(event) =>
                setForm((f) => ({ ...f, sku: event.target.value.toUpperCase() }))
              }
              placeholder="RIZ-5"
              required
            />
          </div>
          <div>
            <Label htmlFor="product-price">Prix ({currency})</Label>
            <Input
              id="product-price"
              type="number"
              min="0"
              step={exponent === 0 ? "1" : "0.01"}
              value={form.price}
              onChange={(event) =>
                setForm((f) => ({ ...f, price: event.target.value }))
              }
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="product-threshold">Seuil d&apos;alerte</Label>
            <Input
              id="product-threshold"
              type="number"
              min="0"
              step="1"
              value={form.lowStockThreshold}
              onChange={(event) =>
                setForm((f) => ({
                  ...f,
                  lowStockThreshold: event.target.value,
                }))
              }
              required
            />
          </div>
          {product ? (
            <div>
              <Label htmlFor="product-active">Statut</Label>
              <Select
                id="product-active"
                value={form.active ? "active" : "inactive"}
                onChange={(event) =>
                  setForm((f) => ({
                    ...f,
                    active: event.target.value === "active",
                  }))
                }
              >
                <option value="active">Actif</option>
                <option value="inactive">Inactif</option>
              </Select>
            </div>
          ) : (
            <div>
              <Label htmlFor="product-stock">Stock initial</Label>
              <Input
                id="product-stock"
                type="number"
                min="0"
                step="1"
                value={form.stockQty}
                onChange={(event) =>
                  setForm((f) => ({ ...f, stockQty: event.target.value }))
                }
                required
              />
            </div>
          )}
        </div>

        {product ? (
          <p className="text-xs text-slate-500">
            Le stock se modifie via « Ajuster le stock » pour garder une trace
            des mouvements.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            {product ? "Enregistrer" : "Créer le produit"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StockModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"restock" | "inventory">("restock");
  const [value, setValue] = useState("1");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const quantity = Number(value);
      if (!Number.isInteger(quantity)) {
        throw new Error("Veuillez saisir un entier.");
      }
      if (mode === "restock") {
        if (quantity <= 0) {
          throw new Error("La quantité à ajouter doit être positive.");
        }
        return postJson(`/products/${product.id}/stock`, {
          mode: "restock",
          quantity,
        });
      }
      if (quantity < 0) {
        throw new Error("Le stock ne peut pas être négatif.");
      }
      return postJson(`/products/${product.id}/stock`, {
        mode: "inventory",
        newQty: quantity,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (caught) => {
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "Erreur inattendue.",
      );
    },
  });

  return (
    <Modal open onClose={onClose} title={`Ajuster le stock — ${product.name}`}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-600">Stock actuel</span>
          <span className="font-semibold tabular-nums text-slate-900">
            {product.stockQty}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode("restock");
              setValue("1");
            }}
            className={
              mode === "restock"
                ? "rounded-lg border-2 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
                : "rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            }
          >
            Réapprovisionner
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("inventory");
              setValue(String(product.stockQty));
            }}
            className={
              mode === "inventory"
                ? "rounded-lg border-2 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
                : "rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            }
          >
            Inventaire
          </button>
        </div>
        <div>
          <Label htmlFor="stock-value">
            {mode === "restock"
              ? "Quantité à ajouter"
              : "Nouvelle quantité en stock"}
          </Label>
          <Input
            id="stock-value"
            type="number"
            min={mode === "restock" ? "1" : "0"}
            step="1"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            required
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            Valider
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProductsPage() {
  const user = useSession();
  const canManage = user.role === "OWNER" || user.role === "MANAGER";
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["products", "list", canManage ? "all" : "active"],
    queryFn: () =>
      apiFetch<ProductsPayload>(
        canManage ? "/products?includeInactive=1" : "/products",
      ),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [formKey, setFormKey] = useState(0);

  const products = useMemo(() => {
    const list = data?.products ?? [];
    const query = search.trim().toLowerCase();
    return list
      .filter((product) => showInactive || product.active || !canManage)
      .filter(
        (product) =>
          !query ||
          product.name.toLowerCase().includes(query) ||
          product.sku.toLowerCase().includes(query),
      );
  }, [data, search, showInactive, canManage]);

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-slate-600">
            Impossible de charger les produits.
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Produits</h2>
          <p className="mt-1 text-sm text-slate-600">
            {data.products.length} produit{data.products.length > 1 ? "s" : ""} au
            catalogue.
          </p>
        </div>
        {canManage ? (
          <Button
            onClick={() => {
              setEditing(null);
              setFormKey((key) => key + 1);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            Nouveau produit
          </Button>
        ) : (
          <Badge variant="neutral">
            Consultation seule — rôle caissier
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un produit…"
            className="pl-9"
            aria-label="Rechercher un produit"
          />
        </div>
        {canManage ? (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
              className="size-4 rounded border-slate-300 accent-emerald-600"
            />
            Afficher les produits inactifs
          </label>
        ) : null}
      </div>

      <Card>
        <CardContent className="p-0">
          {products.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <Package className="size-8 text-slate-300" />
              <p className="text-sm text-slate-500">
                Aucun produit à afficher.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Produit</th>
                    <th className="px-5 py-3 font-medium">Prix</th>
                    <th className="px-5 py-3 font-medium">Stock</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => {
                    const low = product.stockQty <= product.lowStockThreshold;
                    return (
                      <tr key={product.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900">
                              {product.name}
                            </span>
                            {!product.active ? (
                              <Badge variant="neutral">Inactif</Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {product.sku}
                          </p>
                        </td>
                        <td className="px-5 py-3 tabular-nums text-slate-700">
                          {formatMoney(product.priceMinor, data.currency)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium tabular-nums text-slate-900">
                              {product.stockQty}
                            </span>
                            <Badge
                              variant={
                                product.stockQty <= 0
                                  ? "danger"
                                  : low
                                    ? "warning"
                                    : "success"
                              }
                            >
                              {product.stockQty <= 0
                                ? "Rupture"
                                : low
                                  ? "Alerte"
                                  : "OK"}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Seuil {product.lowStockThreshold}
                          </p>
                        </td>
                        <td className="px-5 py-3">
                          {canManage ? (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setEditing(product);
                                  setFormKey((key) => key + 1);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                                Modifier
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setStockProduct(product)}
                              >
                                <ArrowUpDown className="size-3.5" />
                                Stock
                              </Button>
                            </div>
                          ) : (
                            <span className="block text-right text-xs text-slate-400">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {formOpen ? (
        <ProductFormModal
          key={`${editing?.id ?? "new"}-${formKey}`}
          open
          product={editing}
          currency={data.currency}
          onClose={() => setFormOpen(false)}
        />
      ) : null}

      {stockProduct ? (
        <StockModal
          product={stockProduct}
          onClose={() => setStockProduct(null)}
        />
      ) : null}
    </div>
  );
}
