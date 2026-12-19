import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Check,
  CloudOff,
  Package,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Store,
  WifiOff,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

const FEATURES = [
  {
    icon: WifiOff,
    title: "La caisse ne s'arrête pas",
    text: "Réseau coupé ? Les ventes sont encaissées localement dans le navigateur et partent dès que la connexion revient.",
  },
  {
    icon: RefreshCw,
    title: "Synchronisation sans doublon",
    text: "Chaque encaissement porte un identifiant unique. Le serveur reconnaît un envoi déjà traité et ne recrée jamais la vente.",
  },
  {
    icon: Package,
    title: "Stock et alertes",
    text: "Le stock évolue par mouvements tracés : ventes, réapprovisionnements, inventaires. Les produits en alerte remontent sur le tableau de bord.",
  },
  {
    icon: ShieldCheck,
    title: "Plusieurs boutiques, plusieurs rôles",
    text: "Chaque boutique ne voit que ses données. Propriétaire, gérant et caissier disposent de droits distincts.",
  },
  {
    icon: ReceiptText,
    title: "Reçus clairs",
    text: "Chaque vente conserve le nom, le SKU et le prix du produit au moment de l'encaissement. Le reçu s'imprime depuis le navigateur.",
  },
  {
    icon: BarChart3,
    title: "Pensé pour le terrain",
    text: "Interface mobile d'abord, montants en francs comoriens, Unicode et accents gérés, déploiement simple derrière Docker.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Store className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            Duka
          </span>
        </div>
        <Link
          href="/login"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          Se connecter
          <ArrowRight className="size-4" />
        </Link>
      </header>

      <section className="relative overflow-hidden border-y border-slate-100 bg-gradient-to-b from-emerald-50/70 to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-medium text-emerald-700">
              <CloudOff className="size-3.5" />
              Caisse &amp; stock pour commerces
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Encaissez et gérez votre stock,
              <span className="text-emerald-600"> même sans réseau.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Duka est une caisse et une gestion de stock pour les boutiques
              d&apos;Afrique. Elle reste utilisable quand la connexion coupe et
              synchronise les ventes dès qu&apos;elle revient, sans jamais les
              compter deux fois.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700"
              >
                Ouvrir la démo
                <ArrowRight className="size-4" />
              </Link>
              <a
                href="#fonctionnalites"
                className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Voir les fonctionnalités
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["PWA installable", "Multi-boutique", "API et serveur MCP", "Tests automatisés"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="size-4 text-emerald-600" />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-emerald-100/60 blur-2xl" />
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Boutique Mlimani
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    Caisse du jour
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                  <CloudOff className="size-3.5" />
                  Hors ligne
                </span>
              </div>
              <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-sm">
                {[
                  ["Riz parfumé 5 kg", "2", "15 000 KMF"],
                  ["Sucre 1 kg", "1", "1 800 KMF"],
                  ["Huile végétale 1 L", "1", "2 500 KMF"],
                ].map(([name, qty, total]) => (
                  <div key={name} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-800">{name}</p>
                      <p className="text-xs text-slate-500">Quantité {qty}</p>
                    </div>
                    <span className="tabular-nums text-slate-700">{total}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-emerald-600 px-4 py-3 text-white">
                <span className="text-sm font-medium">Total encaissé</span>
                <span className="text-lg font-semibold tabular-nums">
                  19 300 KMF
                </span>
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <RefreshCw className="size-4 shrink-0" />
                1 vente en attente de synchronisation
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="mx-auto max-w-6xl px-6 py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            Ce qui compte à l&apos;heure de la fermeture
          </h2>
          <p className="mt-3 text-slate-600">
            Duka a été conçu autour des contraintes réelles du terrain : réseau
            instable, plusieurs vendeurs, produits à surveiller, reçus à donner.
          </p>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <feature.icon className="size-5 text-emerald-600" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {feature.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Store className="size-4 text-emerald-600" />
            Duka — caisse &amp; stock pour boutiques
          </div>
          <Link href="/login" className="hover:text-slate-800">
            Espace boutique
          </Link>
        </div>
      </footer>
    </main>
  );
}
