"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/components/session-provider";
import { apiFetch } from "@/lib/client/api";
import { formatMoney } from "@/lib/domain/money";
import { formatDateTime, paymentLabel } from "@/lib/format";
import type { Sale } from "@/lib/types";

type SalePayload = { sale: Sale; currency: string };

export default function SaleDetailPage() {
  const params = useParams<{ id: string }>();
  const user = useSession();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["sale", params.id],
    queryFn: () => apiFetch<SalePayload>(`/sales/${params.id}`),
  });

  if (isPending) {
    return <div className="h-96 max-w-lg animate-pulse rounded-md bg-paper" />;
  }

  if (isError || !data) {
    return (
      <Card className="max-w-lg">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-muted">
            Cette vente est introuvable dans votre boutique.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => refetch()}>
              Réessayer
            </Button>
            <Link href="/sales">
              <Button variant="ghost">Retour aux ventes</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { sale } = data;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/sales"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          Retour aux ventes
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" />
          Imprimer le reçu
        </Button>
      </div>

      <div className="receipt-print mx-auto max-w-lg rounded-md border border-line bg-surface p-6 ">
        <div className="border-b border-dashed border-line-strong pb-4 text-center">
          <p className="text-lg font-semibold text-ink">
            {user.tenant.name}
          </p>
          <p className="mt-1 text-sm font-medium text-muted">Reçu de vente</p>
        </div>

        <dl className="space-y-1.5 py-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Date</dt>
            <dd className="text-right font-medium text-ink">
              {formatDateTime(sale.occurredAt)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Caissier</dt>
            <dd className="text-right font-medium text-ink">
              {sale.user.name}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Paiement</dt>
            <dd className="text-right font-medium text-ink">
              {paymentLabel(sale.paymentMethod)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Référence</dt>
            <dd className="text-right font-mono text-xs text-muted">
              {sale.clientId.slice(0, 8).toUpperCase()}
            </dd>
          </div>
        </dl>

        <table className="w-full border-t border-dashed border-line-strong text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-muted">
              <th className="py-2 text-left font-medium">Article</th>
              <th className="py-2 text-center font-medium">Qté</th>
              <th className="py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2 pr-3">
                  <p className="font-medium text-ink">
                    {item.nameSnapshot}
                  </p>
                  <p className="text-xs text-muted">
                    {item.skuSnapshot} ·{" "}
                    {formatMoney(item.unitPriceMinor, sale.currency)} l&apos;unité
                  </p>
                </td>
                <td className="py-2 text-center tabular-nums text-ink">
                  {item.quantity}
                </td>
                <td className="py-2 text-right tabular-nums text-ink">
                  {formatMoney(item.lineTotalMinor, sale.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 border-t border-dashed border-line-strong pt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted">Total</span>
            <span className="font-mono text-base font-semibold tabular-nums text-ink">
              {formatMoney(sale.totalMinor, sale.currency)}
            </span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Merci de votre visite.
        </p>
      </div>
    </div>
  );
}
