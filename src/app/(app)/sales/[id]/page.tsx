"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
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
    return <div className="h-96 max-w-lg animate-pulse rounded-xl bg-slate-100" />;
  }

  if (isError || !data) {
    return (
      <Card className="max-w-lg">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <ReceiptText className="size-8 text-slate-300" />
          <p className="text-sm text-slate-600">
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
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          Retour aux ventes
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" />
          Imprimer le reçu
        </Button>
      </div>

      <div className="receipt-print mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="border-b border-dashed border-slate-300 pb-4 text-center">
          <p className="text-lg font-semibold text-slate-900">
            {user.tenant.name}
          </p>
          <p className="mt-1 text-sm font-medium text-slate-600">Reçu de vente</p>
        </div>

        <dl className="space-y-1.5 py-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Date</dt>
            <dd className="text-right font-medium text-slate-800">
              {formatDateTime(sale.occurredAt)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Caissier</dt>
            <dd className="text-right font-medium text-slate-800">
              {sale.user.name}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Paiement</dt>
            <dd className="text-right font-medium text-slate-800">
              {paymentLabel(sale.paymentMethod)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Référence</dt>
            <dd className="text-right font-mono text-xs text-slate-600">
              {sale.clientId.slice(0, 8).toUpperCase()}
            </dd>
          </div>
        </dl>

        <table className="w-full border-t border-dashed border-slate-300 text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 text-left font-medium">Article</th>
              <th className="py-2 text-center font-medium">Qté</th>
              <th className="py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2 pr-3">
                  <p className="font-medium text-slate-800">
                    {item.nameSnapshot}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.skuSnapshot} ·{" "}
                    {formatMoney(item.unitPriceMinor, sale.currency)} l&apos;unité
                  </p>
                </td>
                <td className="py-2 text-center tabular-nums text-slate-700">
                  {item.quantity}
                </td>
                <td className="py-2 text-right tabular-nums text-slate-800">
                  {formatMoney(item.lineTotalMinor, sale.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 border-t border-dashed border-slate-300 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total</span>
            <span className="text-xl font-semibold tabular-nums text-slate-900">
              {formatMoney(sale.totalMinor, sale.currency)}
            </span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Merci de votre visite.
        </p>
      </div>
    </div>
  );
}
