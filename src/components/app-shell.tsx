"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  CloudOff,
  LayoutDashboard,
  Loader2,
  LogOut,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Wifi,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { postJson } from "@/lib/client/api";
import { useOnlineStatus, usePendingSales } from "@/lib/offline/hooks";
import { roleLabel } from "@/lib/format";
import type { SessionUser } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/pos", label: "Caisse", icon: ShoppingCart },
  { href: "/products", label: "Produits", icon: Package },
  { href: "/sales", label: "Ventes", icon: ReceiptText },
  { href: "/settings", label: "Réglages", icon: Settings },
] as const;

function pageTitle(pathname: string): string {
  const match = NAV.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (pathname.startsWith("/sales/") && pathname !== "/sales") {
    return "Reçu de vente";
  }
  return match?.label ?? "Duka";
}

function Wordmark() {
  return (
    <div className="leading-tight">
      <p className="text-base font-semibold tracking-tight">Duka</p>
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
        Caisse &amp; stock
      </p>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const online = useOnlineStatus();
  const { count } = usePendingSales();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await postJson("/auth/logout", {});
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-surface md:flex">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <Wordmark />
        </div>

        <div className="mx-4 mt-4 border-l-2 border-accent bg-accent-soft px-3 py-2">
          <p className="truncate text-sm font-medium text-accent">
            {user.tenant.name}
          </p>
          <p className="text-xs text-muted">{user.tenant.currency}</p>
        </div>

        <nav className="mt-4 flex-1 space-y-0.5 px-3">
          {NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent text-white"
                    : "text-muted hover:bg-paper hover:text-ink",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/pos" && count > 0 ? (
                  <span
                    className={cn(
                      "ml-auto font-mono text-xs",
                      active ? "text-white/80" : "text-warning",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted">
              {roleLabel(user.role)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
            Se déconnecter
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-60">
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="md:hidden">
                <Wordmark />
              </div>
              <div className="hidden min-w-0 md:block">
                <h1 className="truncate text-base font-semibold">
                  {pageTitle(pathname)}
                </h1>
                <p className="truncate text-xs text-muted">
                  {user.tenant.name} · {roleLabel(user.role)}
                </p>
              </div>
              <h1 className="truncate text-base font-semibold md:hidden">
                {pageTitle(pathname)}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {online ? (
                <Badge variant="success" title="Connexion active">
                  <Wifi className="size-3.5" />
                  <span className="hidden sm:inline">En ligne</span>
                </Badge>
              ) : (
                <Badge variant="warning" title="Hors ligne">
                  <CloudOff className="size-3.5" />
                  <span className="hidden sm:inline">Hors ligne</span>
                </Badge>
              )}

              {count > 0 ? (
                <Link
                  href="/pos"
                  title="Voir les ventes en attente de synchronisation"
                >
                  <Badge variant="info">
                    {count}
                    <span className="hidden sm:inline">
                      à synchroniser
                    </span>
                  </Badge>
                </Link>
              ) : null}

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Se déconnecter"
                title="Se déconnecter"
                className="rounded-md p-2 text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50 md:hidden"
              >
                {loggingOut ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <LogOut className="size-4" />
                )}
              </button>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 sm:px-6 md:hidden">
            {NAV.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-accent text-white"
                      : "text-muted hover:bg-paper hover:text-ink",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                  {item.href === "/pos" && count > 0 ? (
                    <span className="font-mono text-[10px]">{count}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
