export type Role = "OWNER" | "MANAGER" | "CASHIER";
export type PaymentMethod = "CASH" | "MOBILE_MONEY";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string;
  tenant: {
    id: string;
    name: string;
    currency: string;
  };
};

export type Product = {
  id: string;
  tenantId: string;
  name: string;
  sku: string;
  priceMinor: number;
  stockQty: number;
  lowStockThreshold: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SaleItem = {
  id: string;
  saleId: string;
  productId: string;
  nameSnapshot: string;
  skuSnapshot: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
  position: number;
};

export type Sale = {
  id: string;
  tenantId: string;
  userId: string;
  clientId: string;
  paymentMethod: PaymentMethod;
  currency: string;
  totalMinor: number;
  occurredAt: string;
  receivedAt: string;
  items: SaleItem[];
  user: { id: string; name: string };
};

export type DashboardData = {
  shop: { name: string; currency: string };
  day: { start: string; end: string };
  salesToday: { count: number; totalMinor: number };
  productCount: number;
  lowStockCount: number;
  lowStock: {
    id: string;
    name: string;
    sku: string;
    stockQty: number;
    lowStockThreshold: number;
  }[];
  stockValueMinor: number;
  recentSales: Sale[];
};

export type SettingsData = {
  id: string;
  name: string;
  currency: string;
  users: {
    id: string;
    name: string;
    email: string;
    role: Role;
  }[];
};

export type PendingSale = {
  clientId: string;
  paymentMethod: PaymentMethod;
  currency: string;
  totalMinor: number;
  occurredAt: string;
  items: {
    productId: string;
    name: string;
    sku: string;
    unitPriceMinor: number;
    quantity: number;
  }[];
  status: "pending" | "syncing" | "failed";
  error?: string;
};
