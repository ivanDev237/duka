"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CloudOff,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSession } from "@/components/session-provider";
import { apiFetch, ApiError } from "@/lib/client/api";
import { formatMoney } from "@/lib/domain/money";
import { formatDateTime } from "@/lib/format";
import type { PaymentMethod, Product } from "@/lib/types";
import {
  useCartStore,
  cartTotalMinor,
} from "@/lib/offline/cart-store";
import {
  cacheProducts,
  decrementCachedStock,
  enqueueSale,
  getCachedProducts,
  type LocalProduct,
} from "@/lib/offline/db";
import { newClientId } from "@/lib/offline/client-id";
import { useOnlineStatus, usePendingSales } from "@/lib/offline/hooks";
import {
  discardPendingSale,
  retryPendingSale,
  syncPendingSales,
} from "@/lib/offline/sync";

type Notice = { type: "success" | "error"; text: string };

export default function PosPage() {
  const user = useSession();
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const { sales: pendingSales, count: pendingCount } = usePendingSales();

  const [cachedProducts, setCachedProducts] = useState<LocalProduct[]>([]);
  const [cacheLoaded, setCacheLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const items = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.add);
  const increment = useCartStore((state) => state.increment);
  const decrement = useCartStore((state) => state.decrement);
  const removeItem = useCartStore((state) => state.remove);
  const clearCart = useCartStore((state) => state.clear);

  const currency = user.tenant.currency;

  const { data: serverPayload } = useQuery({
    queryKey: ["products", "pos"],
    queryFn: () =>
      apiFetch<{ products: Product[]; currency: string }>("/products"),
    enabled: online,
    refetchInterval: online ? 20_000 : false,
  });

  // Le serveur fait foi dès qu'il répond ; sinon on affiche le catalogue local.
  const products: LocalProduct[] = serverPayload?.products ?? cachedProducts;
  const ready = cacheLoaded || Boolean(serverPayload);

  // 1. Charge le catalogue conservé dans IndexedDB (utile hors ligne).
  useEffect(() => {
    let cancelled = false;
    getCachedProducts()
      .then((cached) => {
        if (!cancelled) {
          setCachedProducts(cached);
          setCacheLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCacheLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Dès que le serveur répond, il remplit le cache local.
  useEffect(() => {
    if (!serverPayload) {
      return;
    }
    void cacheProducts(serverPayload.products).catch(() => undefined);
  }, [serverPayload]);

  // 3. Réhydrate le panier persisté et synchronise les ventes en attente.
  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function runSync() {
      const result = await syncPendingSales();
      if (!cancelled && result.synced > 0) {
        void queryClient.invalidateQueries({ queryKey: ["products", "pos"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        void queryClient.invalidateQueries({ queryKey: ["sales"] });
      }
    }

    void runSync();
    const onOnline = () => {
      void runSync();
    };
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(() => {
      if (navigator.onLine) {
        void runSync();
      }
    }, 20_000);

    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
  }, [queryClient]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products
      .filter((product) => product.active)
      .filter(
        (product) =>
          !query ||
          product.name.toLowerCase().includes(query) ||
          product.sku.toLowerCase().includes(query),
      );
  }, [products, search]);

  function quantityInCart(productId: string): number {
    return items.find((item) => item.productId === productId)?.quantity ?? 0;
  }

  function handleAdd(product: LocalProduct) {
    const inCart = quantityInCart(product.id);
    if (product.stockQty <= 0 || inCart >= product.stockQty) {
      return;
    }
    addItem(product);
  }

  async function handleCheckout() {
    if (items.length === 0 || submitting) {
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const clientId = newClientId();
      const now = new Date().toISOString();
      const totalMinor = cartTotalMinor(items);

      await enqueueSale({
        clientId,
        paymentMethod,
        currency,
        totalMinor,
        occurredAt: now,
        createdAt: now,
        items: items.map((item) => ({
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          unitPriceMinor: item.unitPriceMinor,
          quantity: item.quantity,
        })),
        status: "pending",
      });

      // La vente est persistée localement : on vide le panier tout de suite
      // pour rendre un double clic impossible, même si la suite échoue.
      const soldItems = items;
      clearCart();
      setPaymentMethod("CASH");

      try {
        await decrementCachedStock(
          soldItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        );
        setCachedProducts((current) =>
          current.map((product) => {
            const line = soldItems.find(
              (item) => item.productId === product.id,
            );
            return line
              ? { ...product, stockQty: product.stockQty - line.quantity }
              : product;
          }),
        );
        queryClient.setQueryData<{ products: Product[]; currency: string }>(
          ["products", "pos"],
          (current) =>
            current
              ? {
                  ...current,
                  products: current.products.map((product) => {
                    const line = soldItems.find(
                      (item) => item.productId === product.id,
                    );
                    return line
                      ? {
                          ...product,
                          stockQty: product.stockQty - line.quantity,
                        }
                      : product;
                  }),
                }
              : current,
        );
      } catch {
        // Le cache local n'a pas pu être mis à jour ; le serveur fera foi à
        // la prochaine synchronisation.
      }

      if (online) {
        const result = await syncPendingSales();
        if (result.synced > 0) {
          setNotice({
            type: "success",
            text: "Vente enregistrée et synchronisée.",
          });
          void queryClient.invalidateQueries({ queryKey: ["products", "pos"] });
          void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          void queryClient.invalidateQueries({ queryKey: ["sales"] });
        } else {
          setNotice({
            type: "success",
            text: "Vente enregistrée. Synchronisation en attente.",
          });
        }
      } else {
        setNotice({
          type: "success",
          text: "Vente enregistrée hors ligne. Elle sera synchronisée automatiquement.",
        });
      }
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof ApiError
            ? error.message
            : "Impossible d'enregistrer la vente.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const totalMinor = cartTotalMinor(items);

  return (
    <div className="space-y-5">
      {!online ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CloudOff className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Mode hors ligne</p>
            <p className="mt-0.5 text-amber-800">
              Vous pouvez continuer à encaisser. Les ventes seront envoyées dès
              que la connexion revient.
            </p>
          </div>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className={
            notice.type === "success"
              ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {notice.text}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un produit ou un SKU…"
              className="pl-9"
              aria-label="Rechercher un produit"
            />
          </div>

          {!ready ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-28 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-slate-500">
                {products.length === 0
                  ? "Aucun produit dans le catalogue. Ajoutez des produits depuis l'onglet Produits."
                  : "Aucun produit ne correspond à cette recherche."}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((product) => {
                const inCart = quantityInCart(product.id);
                const disabled =
                  product.stockQty <= 0 || inCart >= product.stockQty;
                const low = product.stockQty <= product.lowStockThreshold;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleAdd(product)}
                    disabled={disabled}
                    className="group rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-emerald-300 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {product.sku}
                        </p>
                      </div>
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                        <Plus className="size-4" />
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold tabular-nums text-slate-900">
                        {formatMoney(product.priceMinor, currency)}
                      </span>
                      <Badge
                        variant={
                          product.stockQty <= 0
                            ? "danger"
                            : low
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {product.stockQty <= 0
                          ? "Rupture"
                          : `${product.stockQty} en stock`}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="size-4 text-emerald-600" />
                Panier
              </CardTitle>
              {items.length > 0 ? (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600"
                >
                  Vider
                </button>
              ) : null}
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Touchez un produit pour l&apos;ajouter au panier.
                </p>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => {
                    const product = products.find(
                      (candidate) => candidate.id === item.productId,
                    );
                    const maxQty = product?.stockQty ?? Number.MAX_SAFE_INTEGER;
                    return (
                      <li key={item.productId} className="flex gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatMoney(item.unitPriceMinor, currency)} ×{" "}
                            {item.quantity}
                          </p>
                          <div className="mt-2 inline-flex items-center rounded-lg border border-slate-200">
                            <button
                              type="button"
                              aria-label="Diminuer la quantité"
                              onClick={() => decrement(item.productId)}
                              className="flex size-7 items-center justify-center text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="size-3.5" />
                            </button>
                            <span className="w-8 text-center text-sm tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Augmenter la quantité"
                              onClick={() => increment(item.productId)}
                              disabled={item.quantity >= maxQty}
                              className="flex size-7 items-center justify-center text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
                            >
                              <Plus className="size-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col items-end justify-between">
                          <span className="text-sm font-semibold tabular-nums text-slate-900">
                            {formatMoney(
                              item.unitPriceMinor * item.quantity,
                              currency,
                            )}
                          </span>
                          <button
                            type="button"
                            aria-label={`Retirer ${item.name}`}
                            onClick={() => removeItem(item.productId)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Moyen de paiement
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CASH")}
                    aria-pressed={paymentMethod === "CASH"}
                    className={
                      paymentMethod === "CASH"
                        ? "rounded-lg border-2 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
                        : "rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    }
                  >
                    Espèces
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("MOBILE_MONEY")}
                    aria-pressed={paymentMethod === "MOBILE_MONEY"}
                    className={
                      paymentMethod === "MOBILE_MONEY"
                        ? "rounded-lg border-2 border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
                        : "rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    }
                  >
                    Mobile Money
                  </button>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Total</span>
                <span className="text-xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(totalMinor, currency)}
                </span>
              </div>

              <Button
                size="lg"
                className="mt-4 w-full"
                disabled={items.length === 0 || submitting}
                onClick={handleCheckout}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Enregistrement…
                  </>
                ) : (
                  "Encaisser"
                )}
              </Button>
              <p className="mt-3 text-center text-xs text-slate-500">
                Le total est recalculé par le serveur à la synchronisation.
              </p>
            </CardContent>
          </Card>

          {pendingSales.length > 0 ? (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>
                  Ventes en attente
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {pendingCount}
                  </span>
                </CardTitle>
                {online ? (
                  <button
                    type="button"
                    onClick={() => {
                      void syncPendingSales().then((result) => {
                        if (result.synced > 0) {
                          setNotice({
                            type: "success",
                            text: `${result.synced} vente${result.synced > 1 ? "s" : ""} synchronisée${result.synced > 1 ? "s" : ""}.`,
                          });
                          void queryClient.invalidateQueries({
                            queryKey: ["products", "pos"],
                          });
                          void queryClient.invalidateQueries({
                            queryKey: ["dashboard"],
                          });
                          void queryClient.invalidateQueries({
                            queryKey: ["sales"],
                          });
                        }
                      });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    <RefreshCw className="size-3.5" />
                    Synchroniser
                  </button>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingSales.map((sale) => (
                  <div
                    key={sale.clientId}
                    className="rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-800">
                          {formatMoney(sale.totalMinor, sale.currency)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(sale.createdAt)} ·{" "}
                          {sale.items
                            .map((item) => `${item.quantity}× ${item.name}`)
                            .join(", ")}
                        </p>
                      </div>
                      <Badge
                        variant={
                          sale.status === "failed"
                            ? "danger"
                            : sale.status === "syncing"
                              ? "info"
                              : "warning"
                        }
                      >
                        {sale.status === "failed"
                          ? "Échec"
                          : sale.status === "syncing"
                            ? "Envoi…"
                            : "En attente"}
                      </Badge>
                    </div>
                    {sale.error ? (
                      <p className="mt-2 rounded bg-rose-50 px-2 py-1 text-xs text-rose-700">
                        {sale.error}
                      </p>
                    ) : null}
                    {sale.status === "failed" ? (
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void retryPendingSale(sale.clientId)}
                        >
                          Réessayer
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void discardPendingSale(sale.clientId)}
                        >
                          Supprimer
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
