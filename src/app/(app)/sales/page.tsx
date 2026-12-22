"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/client/api";
import { formatMoney } from "@/lib/domain/money";
import { formatDateTime, paymentLabel } from "@/lib/format";
import type { Sale } from "@/lib/types";

type SalesPayload = { sales: Sale[]; currency: string };

export default function SalesPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["sales"],
    queryFn: () => apiFetch<SalesPayload>("/sales?limit=100"),
  });

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 animate-pulse rounded-md bg-paper" />
        <div className="h-64 animate-pulse rounded-md bg-paper" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-muted">
            Impossible de charger les ventes.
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
          <h2 className="text-xl font-semibold text-ink">Ventes</h2>
          <p className="mt-1 text-sm text-muted">
            Les {data.sales.length} dernières ventes de la boutique.
          </p>
        </div>
        <Link href="/pos">
          <Button>
            Nouvelle vente
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-0">
          {data.sales.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted">
                Aucune vente enregistrée pour le moment.
              </p>
              <Link href="/pos" className="mt-4 inline-block">
                <Button size="sm">Ouvrir la caisse</Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {data.sales.map((sale) => (
                <li key={sale.id}>
                  <Link
                    href={`/sales/${sale.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">
                          {sale.items
                            .slice(0, 2)
                            .map(
                              (item) =>
                                `${item.quantity}× ${item.nameSnapshot}`,
                            )
                            .join(", ")}
                          {sale.items.length > 2
                            ? ` +${sale.items.length - 2}`
                            : ""}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {formatDateTime(sale.occurredAt)} · {sale.user.name}
                      </p>
                    </div>
                    <div className="hidden sm:block">
                      <Badge
                        variant={
                          sale.paymentMethod === "CASH" ? "neutral" : "info"
                        }
                      >
                        {paymentLabel(sale.paymentMethod)}
                      </Badge>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-ink">
                      {formatMoney(sale.totalMinor, sale.currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
