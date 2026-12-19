#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { DukaClient } from "./client.js";
import { dayRange, formatMoney, todayInShopTimeZone } from "./format.js";

const baseUrl = (process.env.DUKA_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const email = process.env.DUKA_EMAIL;
const password = process.env.DUKA_PASSWORD;

if (!email || !password) {
  console.error(
    "DUKA_EMAIL et DUKA_PASSWORD sont requis pour authentifier le serveur MCP.",
  );
  process.exit(1);
}

const client = new DukaClient({ baseUrl, email, password });

type ApiProduct = {
  id: string;
  name: string;
  sku: string;
  priceMinor: number;
  stockQty: number;
  lowStockThreshold: number;
  active: boolean;
};

type ApiSaleItem = {
  nameSnapshot: string;
  skuSnapshot: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

type ApiSale = {
  id: string;
  paymentMethod: "CASH" | "MOBILE_MONEY";
  currency: string;
  totalMinor: number;
  occurredAt: string;
  user: { id: string; name: string };
  items: ApiSaleItem[];
};

type ProductsResponse = { products: ApiProduct[]; currency: string };
type SalesResponse = { sales: ApiSale[]; currency: string };
type DashboardResponse = {
  shop: { name: string; currency: string };
  salesToday: { count: number; totalMinor: number };
  productCount: number;
  lowStockCount: number;
  lowStock: ApiProduct[];
  stockValueMinor: number;
};

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function json(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function presentProduct(product: ApiProduct, currency: string) {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: formatMoney(product.priceMinor, currency),
    priceMinor: product.priceMinor,
    stockQty: product.stockQty,
    lowStockThreshold: product.lowStockThreshold,
    lowStock: product.stockQty <= product.lowStockThreshold,
    active: product.active,
  };
}

const server = new McpServer({
  name: "duka-mcp",
  version: "0.1.0",
});

server.registerTool(
  "search_products",
  {
    title: "Rechercher des produits",
    description:
      "Recherche des produits actifs de la boutique Duka par nom ou SKU. Retourne le prix, le stock courant, le seuil d'alerte et l'état d'alerte.",
    inputSchema: {
      query: z
        .string()
        .optional()
        .describe("Texte cherché dans le nom ou le SKU. Vide = tous les produits actifs."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Nombre maximum de produits retournés (défaut 20)."),
    },
    annotations: readOnly,
  },
  async ({ query, limit }) => {
    const params = new URLSearchParams();
    if (query?.trim()) {
      params.set("search", query.trim());
    }
    const suffix = params.size > 0 ? `?${params.toString()}` : "";
    const data = await client.get<ProductsResponse>(`/api/products${suffix}`);
    const products = data.products
      .slice(0, limit ?? 20)
      .map((product) => presentProduct(product, data.currency));

    return json({
      shopCurrency: data.currency,
      count: products.length,
      products,
    });
  },
);

server.registerTool(
  "get_stock",
  {
    title: "Consulter le stock d'un produit",
    description:
      "Retourne le stock courant d'un produit identifié par son SKU ou son identifiant. Indique si le produit est au niveau d'alerte.",
    inputSchema: {
      sku: z.string().optional().describe("SKU du produit (insensible à la casse)."),
      product_id: z.string().optional().describe("Identifiant technique du produit."),
    },
    annotations: readOnly,
  },
  async ({ sku, product_id }) => {
    if (!sku && !product_id) {
      throw new Error("Fournir soit 'sku', soit 'product_id'.");
    }

    if (product_id) {
      const data = await client.get<{ product: ApiProduct; currency: string }>(
        `/api/products/${encodeURIComponent(product_id)}`,
      );
      return json(presentProduct(data.product, data.currency));
    }

    const data = await client.get<ProductsResponse>("/api/products");
    const wanted = sku!.trim().toUpperCase();
    const product = data.products.find(
      (candidate) => candidate.sku.toUpperCase() === wanted,
    );
    if (!product) {
      throw new Error(`Aucun produit actif avec le SKU « ${sku} ».`);
    }
    return json(presentProduct(product, data.currency));
  },
);

server.registerTool(
  "list_low_stock_products",
  {
    title: "Lister les produits en alerte de stock",
    description:
      "Liste les produits actifs dont le stock courant est inférieur ou égal au seuil d'alerte, triés du plus critique au moins critique.",
    inputSchema: {
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Nombre maximum de produits retournés (défaut 20)."),
    },
    annotations: readOnly,
  },
  async ({ limit }) => {
    const data = await client.get<ProductsResponse>("/api/products");
    const low = data.products
      .filter((product) => product.stockQty <= product.lowStockThreshold)
      .sort((a, b) => a.stockQty - b.stockQty)
      .slice(0, limit ?? 20)
      .map((product) => presentProduct(product, data.currency));

    return json({
      shopCurrency: data.currency,
      count: low.length,
      products: low,
    });
  },
);

server.registerTool(
  "get_daily_sales",
  {
    title: "Résumé des ventes d'une journée",
    description:
      "Résume les ventes d'une journée métier (heure de Moroni) : nombre de ventes, chiffre d'affaires, répartition par moyen de paiement et meilleurs produits. La date par défaut est aujourd'hui.",
    inputSchema: {
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Format attendu : AAAA-MM-JJ.")
        .optional()
        .describe("Journée au format AAAA-MM-JJ (défaut : aujourd'hui)."),
    },
    annotations: readOnly,
  },
  async ({ date }) => {
    const day = date ?? todayInShopTimeZone();
    const { from, to } = dayRange(day);
    const data = await client.get<SalesResponse>(
      `/api/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=200`,
    );

    const sales = data.sales;
    const totalMinor = sales.reduce((sum, sale) => sum + sale.totalMinor, 0);
    const byPayment: Record<string, { count: number; totalMinor: number }> = {};
    const byProduct = new Map<
      string,
      { name: string; sku: string; quantity: number; totalMinor: number }
    >();

    for (const sale of sales) {
      const bucket = byPayment[sale.paymentMethod] ?? {
        count: 0,
        totalMinor: 0,
      };
      bucket.count += 1;
      bucket.totalMinor += sale.totalMinor;
      byPayment[sale.paymentMethod] = bucket;

      for (const item of sale.items) {
        const entry = byProduct.get(item.skuSnapshot) ?? {
          name: item.nameSnapshot,
          sku: item.skuSnapshot,
          quantity: 0,
          totalMinor: 0,
        };
        entry.quantity += item.quantity;
        entry.totalMinor += item.lineTotalMinor;
        byProduct.set(item.skuSnapshot, entry);
      }
    }

    const topProducts = [...byProduct.values()]
      .sort((a, b) => b.totalMinor - a.totalMinor)
      .slice(0, 5)
      .map((product) => ({
        ...product,
        total: formatMoney(product.totalMinor, data.currency),
      }));

    return json({
      date: day,
      currency: data.currency,
      salesCount: sales.length,
      totalMinor,
      total: formatMoney(totalMinor, data.currency),
      note:
        sales.length >= 200
          ? "Résultat limité aux 200 ventes les plus récentes de la journée."
          : undefined,
      byPaymentMethod: Object.fromEntries(
        Object.entries(byPayment).map(([method, value]) => [
          method,
          {
            count: value.count,
            totalMinor: value.totalMinor,
            total: formatMoney(value.totalMinor, data.currency),
          },
        ]),
      ),
      topProducts,
    });
  },
);

server.registerTool(
  "list_recent_sales",
  {
    title: "Lister les dernières ventes",
    description:
      "Liste les ventes les plus récentes de la boutique, de la plus récente à la plus ancienne, avec leur détail (articles, moyen de paiement, caissier).",
    inputSchema: {
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Nombre de ventes retournées (défaut 10)."),
    },
    annotations: readOnly,
  },
  async ({ limit }) => {
    const data = await client.get<SalesResponse>(
      `/api/sales?limit=${limit ?? 10}`,
    );

    return json({
      currency: data.currency,
      count: data.sales.length,
      sales: data.sales.map((sale) => ({
        id: sale.id,
        occurredAt: sale.occurredAt,
        cashier: sale.user.name,
        paymentMethod: sale.paymentMethod,
        total: formatMoney(sale.totalMinor, sale.currency),
        totalMinor: sale.totalMinor,
        items: sale.items.map((item) => ({
          name: item.nameSnapshot,
          sku: item.skuSnapshot,
          quantity: item.quantity,
          unitPrice: formatMoney(item.unitPriceMinor, sale.currency),
          lineTotal: formatMoney(item.lineTotalMinor, sale.currency),
        })),
      })),
    });
  },
);

server.registerTool(
  "get_shop_summary",
  {
    title: "Résumé de la boutique",
    description:
      "Retourne l'état de la boutique : ventes du jour, nombre de produits actifs, produits en alerte et valeur du stock.",
    inputSchema: {},
    annotations: readOnly,
  },
  async () => {
    const data = await client.get<DashboardResponse>("/api/dashboard");
    return json({
      shop: data.shop.name,
      currency: data.shop.currency,
      salesToday: {
        count: data.salesToday.count,
        total: formatMoney(data.salesToday.totalMinor, data.shop.currency),
        totalMinor: data.salesToday.totalMinor,
      },
      productCount: data.productCount,
      lowStockCount: data.lowStockCount,
      lowStock: data.lowStock.map((product) => ({
        sku: product.sku,
        name: product.name,
        stockQty: product.stockQty,
        lowStockThreshold: product.lowStockThreshold,
      })),
      stockValue: formatMoney(data.stockValueMinor, data.shop.currency),
      stockValueMinor: data.stockValueMinor,
    });
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `Serveur MCP Duka prêt (API ${baseUrl}, lecture seule).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
