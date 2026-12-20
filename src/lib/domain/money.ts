/**
 * Montants en unités mineures.
 *
 * Un montant est toujours un entier exprimé dans la plus petite unité de la
 * devise : le franc pour le KMF (zéro décimale), le centime pour l'euro.
 * L'exposant dépend uniquement de la devise, jamais du produit.
 */

const CURRENCY_EXPONENTS: Record<string, number> = {
  KMF: 0,
  EUR: 2,
  USD: 2,
};

export const DEFAULT_CURRENCY = "KMF";

/** Les montants sont stockés dans une colonne INT MariaDB (entier signé 32 bits). */
export const MAX_INT32 = 2_147_483_647;

export function currencyExponent(currency: string): number {
  const exponent = CURRENCY_EXPONENTS[currency.toUpperCase()];
  if (exponent === undefined) {
    throw new Error(`Devise non supportée : ${currency}`);
  }
  return exponent;
}

export function isSupportedCurrency(currency: string): boolean {
  return CURRENCY_EXPONENTS[currency.toUpperCase()] !== undefined;
}

/** Formate un montant en unités mineures pour l'affichage. */
export function formatMoney(
  amountMinor: number,
  currency: string,
  locale = "fr-FR",
): string {
  const exponent = currencyExponent(currency);
  const major = amountMinor / 10 ** exponent;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(major);
}

/** Convertit une saisie en unités majeures vers les unités mineures. */
export function toMinor(amountMajor: number, currency: string): number {
  const exponent = currencyExponent(currency);
  const scaled = amountMajor * 10 ** exponent;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || Math.abs(rounded) > MAX_INT32) {
    throw new Error(`Montant hors limites : ${amountMajor} ${currency}`);
  }
  return rounded;
}

/** Convertit des unités mineures vers l'unité majeure (pour les formulaires). */
export function toMajor(amountMinor: number, currency: string): number {
  return amountMinor / 10 ** currencyExponent(currency);
}

/** Somme des lignes, sans arrondi flottant. */
export function sumMinor(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
