import type { PaymentMethod, Role } from "./types";

const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Propriétaire",
  MANAGER: "Gérant",
  CASHIER: "Caissier",
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Espèces",
  MOBILE_MONEY: "Mobile Money",
};

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role];
}

export function paymentLabel(method: PaymentMethod): string {
  return PAYMENT_LABELS[method] ?? method;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(
    new Date(iso),
  );
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeStyle: "short" }).format(
    new Date(iso),
  );
}
