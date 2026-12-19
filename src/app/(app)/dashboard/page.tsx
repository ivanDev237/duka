"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Package,
  ReceiptText,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/components/session-provider";
import { apiFetch } from "@/lib/client/api";
import { formatMoney } from "@/lib/domain/money";
import { formatDateTime, paymentLabel } from "@/lib/format";
import type { DashboardData } from "@/lib/types";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-xl font-semibold leading-tight tabular-nums text-slate-900">
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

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
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-slate-600">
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Bonjour, {user.name.split(" ")[0]} 👋
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Voici l&apos;activité de {data.shop.name}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/pos">
            <Button>
              <ShoppingCart className="size-4" />
              Nouvelle vente
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Ventes du jour"
          value={formatMoney(data.salesToday.totalMinor, currency)}
          hint={`${data.salesToday.count} vente${data.salesToday.count > 1 ? "s" : ""}`}
          icon={TrendingUp}
        />
        <StatCard
          label="Produits en alerte"
          value={String(data.lowStockCount)}
          hint="Stock au seuil ou en dessous"
          icon={AlertTriangle}
        />
        <StatCard
          label="Valeur du stock"
          value={formatMoney(data.stockValueMinor, currency)}
          hint={`${data.productCount} produits actifs`}
          icon={Wallet}
        />
        <StatCard
          label="Produits actifs"
          value={String(data.productCount)}
          hint="Catalogue de la boutique"
          icon={Package}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Dernières ventes</CardTitle>
            <Link
              href="/sales"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Tout voir
              <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentSales.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                <ReceiptText className="size-8 text-slate-300" />
                <p className="text-sm text-slate-500">
                  Aucune vente pour le moment. Encaissez la première depuis la
                  caisse.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recentSales.map((sale) => (
                  <li key={sale.id}>
                    <Link
                      href={`/sales/${sale.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {sale.items
                            .slice(0, 2)
                            .map((item) => `${item.quantity}× ${item.nameSnapshot}`)
                            .join(", ")}
                          {sale.items.length > 2
                            ? ` +${sale.items.length - 2}`
                            : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(sale.occurredAt)} ·{" "}
                          {sale.user.name} · {paymentLabel(sale.paymentMethod)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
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
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Produits
              <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.lowStock.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                Aucun produit en alerte. Le stock est sous contrôle.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.lowStock.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-500">{product.sku}</p>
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
