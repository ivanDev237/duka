"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
    <main className="grid min-h-screen bg-surface lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-accent p-12 text-white lg:flex">
        <span className="text-lg font-semibold tracking-tight">Duka</span>
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/70">
            Caisse &amp; stock
          </p>
          <h1 className="mt-4 max-w-md text-3xl font-semibold leading-tight">
            La caisse qui continue quand le réseau coupe.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80">
            Encaissez, gérez votre stock et retrouvez vos ventes synchronisées
            dès que la connexion revient.
          </p>
        </div>
        <p className="text-xs text-white/60">
          Chaque boutique ne voit que ses propres données.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <span className="text-lg font-semibold tracking-tight lg:hidden">
            Duka
          </span>

          <h2 className="mt-8 text-2xl font-semibold tracking-tight lg:mt-0">
            Connexion à votre boutique
          </h2>
          <p className="mt-2 text-sm text-muted">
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
              <p role="alert" className="bg-danger-soft px-3 py-2 text-sm text-danger">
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

          <div className="mt-8 border border-line p-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
              Comptes de démonstration
            </p>
            <div className="mt-3 divide-y divide-line border-t border-line">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(DEMO_PASSWORD);
                    setError(null);
                  }}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-accent"
                >
                  <span>
                    <span className="font-medium">{account.label}</span>
                    <span className="ml-2 text-xs text-muted">
                      {account.detail}
                    </span>
                  </span>
                  <span className="text-xs text-muted underline underline-offset-4">
                    utiliser
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              Mot de passe commun :{" "}
              <code className="font-mono">{DEMO_PASSWORD}</code>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
