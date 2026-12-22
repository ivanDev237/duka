"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/components/session-provider";
import { apiFetch } from "@/lib/client/api";
import { formatMoney } from "@/lib/domain/money";
import { formatDateTime, paymentLabel } from "@/lib/format";
import type { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const user = useSession();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiFetch<DashboardData>("/dashboard"),
    refetchInterval: 30_000,
  });

  if (isPending) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-md bg-line" />
        <div className="h-24 animate-pulse rounded-md bg-line" />
        <div className="h-64 animate-pulse rounded-md bg-line" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-muted">
            Impossible de charger le tableau de bord. Vérifiez la connexion.
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  const currency = data.shop.currency;
  const stats = [
    {
      label: "Ventes du jour",
      value: formatMoney(data.salesToday.totalMinor, currency),
      hint: `${data.salesToday.count} vente${data.salesToday.count > 1 ? "s" : ""}`,
    },
    {
      label: "Produits en alerte",
      value: String(data.lowStockCount),
      hint: "Stock au seuil ou en dessous",
    },
    {
      label: "Valeur du stock",
      value: formatMoney(data.stockValueMinor, currency),
      hint: `${data.productCount} produits actifs`,
    },
    {
      label: "Produits actifs",
      value: String(data.productCount),
      hint: "Catalogue de la boutique",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            Bonjour, {user.name.split(" ")[0]}
          </h2>
          <p className="mt-1 text-sm text-muted">
            L&apos;activité de {data.shop.name} en un coup d&apos;œil.
          </p>
        </div>
        <Link href="/pos">
          <Button>Nouvelle vente</Button>
        </Link>
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-surface px-5 py-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                {stat.label}
              </p>
              <p className="mt-2 text-xl font-semibold tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-muted">{stat.hint}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Dernières ventes</CardTitle>
            <Link
              href="/sales"
              className="text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
            >
              Tout voir
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentSales.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">
                Aucune vente pour le moment. Encaissez la première depuis la
                caisse.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {data.recentSales.map((sale) => (
                  <li key={sale.id}>
                    <Link
                      href={`/sales/${sale.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-paper"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {sale.items
                            .slice(0, 2)
                            .map((item) => `${item.quantity}× ${item.nameSnapshot}`)
                            .join(", ")}
                          {sale.items.length > 2
                            ? ` +${sale.items.length - 2}`
                            : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatDateTime(sale.occurredAt)} · {sale.user.name} ·{" "}
                          {paymentLabel(sale.paymentMethod)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {formatMoney(sale.totalMinor, sale.currency)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Stock à surveiller</CardTitle>
            <Link
              href="/products"
              className="text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
            >
              Produits
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.lowStock.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">
                Aucun produit en alerte. Le stock est sous contrôle.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {data.lowStock.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {product.name}
                      </p>
                      <p className="font-mono text-xs text-muted">
                        {product.sku}
                      </p>
                    </div>
                    <Badge variant={product.stockQty <= 0 ? "danger" : "warning"}>
                      {product.stockQty} / seuil {product.lowStockThreshold}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
