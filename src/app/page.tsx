import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

const FEATURES = [
  {
    title: "La caisse ne s'arrête pas",
    text: "Réseau coupé ? Les ventes sont encaissées localement dans le navigateur et partent dès que la connexion revient.",
  },
  {
    title: "Synchronisation sans doublon",
    text: "Chaque encaissement porte un identifiant unique. Le serveur reconnaît un envoi déjà traité et ne recrée jamais la vente.",
  },
  {
    title: "Stock et alertes",
    text: "Le stock évolue par mouvements tracés : ventes, réapprovisionnements, inventaires. Les produits en alerte remontent sur le tableau de bord.",
  },
  {
    title: "Plusieurs boutiques, plusieurs rôles",
    text: "Chaque boutique ne voit que ses données. Propriétaire, gérant et caissier disposent de droits distincts.",
  },
  {
    title: "Reçus clairs",
    text: "Chaque vente conserve le nom, le SKU et le prix du produit au moment de l'encaissement. Le reçu s'imprime depuis le navigateur.",
  },
  {
    title: "Pensé pour le terrain",
    text: "Interface mobile d'abord, montants en francs comoriens, accents et caractères Unicode gérés, déploiement simple derrière Docker.",
  },
];

const DEMO_LINES: [string, string, string][] = [
  ["Riz parfumé 5 kg", "2", "15 000 KMF"],
  ["Sucre 1 kg", "1", "1 800 KMF"],
  ["Huile végétale 1 L", "1", "2 500 KMF"],
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <span className="text-lg font-semibold tracking-tight">Duka</span>
          <Link
            href="/login"
            className="text-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent"
          >
            Se connecter
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-14 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            Caisse &amp; stock pour commerces
          </p>
          <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            Encaissez et gérez votre stock, même sans réseau.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">
            Duka est une caisse et une gestion de stock pour les boutiques
            d&apos;Afrique. Elle reste utilisable quand la connexion coupe et
            synchronise les ventes dès qu&apos;elle revient, sans jamais les
            compter deux fois.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-medium text-white hover:bg-accent-strong"
            >
              Ouvrir la démo
            </Link>
            <a
              href="#fonctionnalites"
              className="text-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent"
            >
              Voir les fonctionnalités
            </a>
          </div>
          <ul className="mt-10 grid max-w-lg grid-cols-1 gap-x-8 gap-y-2 text-sm text-muted sm:grid-cols-2">
            {[
              "PWA installable",
              "Multi-boutique",
              "API et serveur MCP",
              "Tests automatisés",
            ].map((item) => (
              <li key={item} className="border-l border-line pl-3">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-line bg-surface p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-muted">
                Boutique Mlimani
              </p>
              <p className="mt-1 text-sm font-semibold">Caisse du jour</p>
            </div>
            <span className="text-xs text-warning">Hors ligne</span>
          </div>

          <div className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
            {DEMO_LINES.map(([name, qty, total]) => (
              <div key={name} className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="font-medium">{name}</p>
                  <p className="text-xs text-muted">Quantité {qty}</p>
                </div>
                <span className="font-mono text-xs">{total}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-baseline justify-between border-t border-ink pt-4">
            <span className="text-sm text-muted">Total encaissé</span>
            <span className="font-mono text-base font-semibold">19 300 KMF</span>
          </div>

          <p className="mt-5 border-l-2 border-warning pl-3 text-xs leading-relaxed text-muted">
            1 vente en attente de synchronisation. Elle partira au retour du
            réseau.
          </p>
        </div>
      </section>

      <section id="fonctionnalites" className="border-t border-line">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Ce qui compte à l&apos;heure de la fermeture
            </h2>
            <p className="mt-3 text-muted">
              Duka a été conçu autour des contraintes réelles du terrain :
              réseau instable, plusieurs vendeurs, produits à surveiller, reçus
              à donner.
            </p>
          </div>
          <dl className="mt-10 grid gap-x-10 gap-y-8 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => (
              <div key={feature.title}>
                <dt className="font-mono text-xs text-muted">
                  {String(index + 1).padStart(2, "0")}
                </dt>
                <dt className="mt-2 text-base font-semibold">{feature.title}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted">
                  {feature.text}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-6 py-8 text-sm text-muted sm:flex-row">
          <span>Duka — caisse &amp; stock pour boutiques</span>
          <Link
            href="/login"
            className="underline decoration-line-strong underline-offset-4 hover:text-ink"
          >
            Espace boutique
          </Link>
        </div>
      </footer>
    </main>
  );
}
