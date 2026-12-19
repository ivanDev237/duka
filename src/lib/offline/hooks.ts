"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listPendingSales,
  pendingSalesCount,
  subscribeLocalChange,
  type LocalPendingSale,
} from "./db";

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}

export function usePendingSales(): {
  sales: LocalPendingSale[];
  count: number;
  refresh: () => void;
} {
  const [sales, setSales] = useState<LocalPendingSale[]>([]);
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    let cancelled = false;
    Promise.all([listPendingSales(), pendingSalesCount()])
      .then(([list, total]) => {
        if (!cancelled) {
          setSales(list);
          setCount(total);
        }
      })
      .catch(() => {
        // IndexedDB indisponible (navigation privée, quota...) : la caisse
        // continue avec les ventes en mémoire.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const cancel = refresh();
    const unsubscribe = subscribeLocalChange(() => {
      refresh();
    });
    return () => {
      cancel();
      unsubscribe();
    };
  }, [refresh]);

  return { sales, count, refresh };
}
