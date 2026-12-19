const CURRENCY_EXPONENTS: Record<string, number> = {
  KMF: 0,
  EUR: 2,
  USD: 2,
};

export function formatMoney(amountMinor: number, currency: string): string {
  const exponent = CURRENCY_EXPONENTS[currency.toUpperCase()] ?? 2;
  const major = amountMinor / 10 ** exponent;
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: exponent,
      maximumFractionDigits: exponent,
    }).format(major);
  } catch {
    return `${major} ${currency}`;
  }
}

/** Date AAAA-MM-JJ dans le fuseau de la boutique (Indian/Comoro, UTC+3). */
export function todayInShopTimeZone(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Indian/Comoro",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Bornes UTC d'une journée métier à Moroni (UTC+3, sans heure d'été).
 * Retourne [début, fin[ en ISO 8601.
 */
export function dayRange(date: string): { from: string; to: string } {
  const start = new Date(`${date}T00:00:00+03:00`);
  if (Number.isNaN(start.getTime())) {
    throw new Error(`Date invalide : ${date} (format attendu AAAA-MM-JJ).`);
  }
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { from: start.toISOString(), to: end.toISOString() };
}
