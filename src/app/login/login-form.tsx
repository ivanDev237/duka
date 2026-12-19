"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Loader2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, postJson } from "@/lib/client/api";

const DEMO_ACCOUNTS = [
  { label: "Propriétaire", email: "patron@duka.demo", detail: "Tout gérer" },
  { label: "Gérant", email: "gerant@duka.demo", detail: "Produits & stock" },
  { label: "Caissier", email: "caisse@duka.demo", detail: "Encaisser" },
];
const DEMO_PASSWORD = "duka1234";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("patron@duka.demo");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await postJson("/auth/login", { email, password });
      router.replace("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Connexion impossible pour le moment.",
      );
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-emerald-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
            <Store className="size-5" />
          </span>
          <span className="text-lg font-semibold">Duka</span>
        </div>
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
            <CloudOff className="size-3.5" />
            Hors ligne, jamais à l&apos;arrêt
          </p>
          <h1 className="mt-5 max-w-md text-3xl font-semibold leading-tight">
            La caisse qui continue quand le réseau coupe.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-emerald-50">
            Encaissez, gérez votre stock et retrouvez vos ventes synchronisées
            dès que la connexion revient.
          </p>
        </div>
        <p className="text-xs text-emerald-200">
          Chaque boutique ne voit que ses propres données.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Store className="size-5" />
              </span>
              <span className="text-lg font-semibold">Duka</span>
            </div>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Connexion à votre boutique
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Entrez vos identifiants pour accéder à la caisse et au stock.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="vous@boutique.com"
              />
            </div>
            <div>
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Connexion…
                </>
              ) : (
                "Se connecter"
              )}
            </Button>
          </form>

          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Comptes de démonstration
            </p>
            <div className="mt-3 grid gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(DEMO_PASSWORD);
                    setError(null);
                  }}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
                >
                  <span>
                    <span className="font-medium text-slate-800">
                      {account.label}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      {account.detail}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">utiliser</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Mot de passe commun : <code className="font-mono">{DEMO_PASSWORD}</code>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
