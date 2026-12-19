"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/components/session-provider";
import { apiFetch, ApiError, patchJson } from "@/lib/client/api";
import { roleLabel } from "@/lib/format";
import type { SettingsData } from "@/lib/types";

type SettingsPayload = { settings: SettingsData };

function SettingsContent({ settings }: { settings: SettingsData }) {
  const user = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isOwner = user.role === "OWNER";

  const [name, setName] = useState(settings.name);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const mutation = useMutation({
    mutationFn: () => patchJson("/settings", { name }),
    onSuccess: () => {
      setMessage({ type: "success", text: "Nom de la boutique enregistré." });
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.refresh();
    },
    onError: (caught) => {
      setMessage({
        type: "error",
        text:
          caught instanceof ApiError
            ? caught.message
            : "Enregistrement impossible.",
      });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    mutation.mutate();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="size-4 text-emerald-600" />
            Boutique
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <Label htmlFor="shop-name">Nom de la boutique</Label>
              <Input
                id="shop-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={!isOwner}
                required
              />
              {!isOwner ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  Seul le propriétaire peut modifier le nom de la boutique.
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="shop-currency">Devise</Label>
              <Input
                id="shop-currency"
                value={settings.currency}
                disabled
                readOnly
              />
              <p className="mt-1.5 text-xs text-slate-500">
                La devise est fixée à la création de la boutique. Les montants
                sont affichés sans décimales pour le KMF.
              </p>
            </div>
            {message ? (
              <p
                role="status"
                className={
                  message.type === "success"
                    ? "rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
                    : "rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
                }
              >
                {message.text}
              </p>
            ) : null}
            {isOwner ? (
              <div className="flex justify-end">
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  Enregistrer
                </Button>
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4 text-emerald-600" />
            Équipe
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-slate-100">
            {settings.users.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {member.name}
                    {member.id === user.id ? (
                      <span className="ml-2 text-xs text-slate-400">(vous)</span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {member.email}
                  </p>
                </div>
                <Badge variant={member.role === "OWNER" ? "success" : "neutral"}>
                  {roleLabel(member.role)}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiFetch<SettingsPayload>("/settings"),
  });

  if (isPending) {
    return <div className="h-64 max-w-2xl animate-pulse rounded-xl bg-slate-100" />;
  }

  if (isError || !data) {
    return (
      <Card className="max-w-2xl">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-slate-600">
            Impossible de charger les réglages.
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <SettingsContent settings={data.settings} />;
}
