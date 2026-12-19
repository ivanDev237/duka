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
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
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

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
        <Store className="size-5" />
      </span>
      {!compact ? (
        <div className="leading-tight">
          <p className="text-base font-semibold tracking-tight text-slate-900">
            Duka
          </p>
          <p className="text-[11px] text-slate-500">Caisse &amp; stock</p>
        </div>
      ) : null}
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
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <BrandMark />
        </div>

        <div className="mx-4 rounded-lg bg-emerald-50 px-3 py-2">
          <p className="truncate text-sm font-medium text-emerald-900">
            {user.tenant.name}
          </p>
          <p className="text-xs text-emerald-700">{user.tenant.currency}</p>
        </div>

        <nav className="mt-5 flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/pos" && count > 0 ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-amber-100 text-amber-800",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-slate-800">
              {user.name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {roleLabel(user.role)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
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
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="md:hidden">
                <BrandMark compact />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                  {pageTitle(pathname)}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {user.tenant.name} · {roleLabel(user.role)}
                </p>
              </div>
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
                    <RefreshCw className="size-3.5" />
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
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 md:hidden"
              >
                {loggingOut ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <LogOut className="size-4" />
                )}
              </button>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto px-4 pb-2 sm:px-6 md:hidden">
            {NAV.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                  {item.href === "/pos" && count > 0 ? (
                    <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-semibold text-amber-950">
                      {count}
                    </span>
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
