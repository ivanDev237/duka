import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Email invalide.");

const sku = z
  .string()
  .trim()
  .min(1, "Le SKU est requis.")
  .max(32, "Le SKU est trop long.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
    "Le SKU ne peut contenir que lettres, chiffres, points, tirets et underscores.",
  );

const nonEmptyName = z
  .string()
  .trim()
  .min(1, "Le nom est requis.")
  .max(80, "Le nom est trop long.");

const isoDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Date invalide.")
  .transform((value) => new Date(value));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Mot de passe requis."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createProductSchema = z.object({
  name: nonEmptyName,
  sku,
  price: z
    .number()
    .finite()
    .min(0, "Le prix ne peut pas être négatif.")
    .max(1_000_000_000),
  lowStockThreshold: z.number().int().min(0).max(1_000_000).default(5),
  stockQty: z.number().int().min(0).max(1_000_000).default(0),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: nonEmptyName,
    sku,
    price: z.number().finite().min(0).max(1_000_000_000),
    lowStockThreshold: z.number().int().min(0).max(1_000_000),
    active: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Aucune modification fournie.",
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const restockSchema = z.object({
  mode: z.literal("restock"),
  quantity: z.number().int().min(1, "La quantité doit être positive.").max(1_000_000),
});

export const inventorySchema = z.object({
  mode: z.literal("inventory"),
  newQty: z.number().int().min(0, "Le stock ne peut pas être négatif.").max(1_000_000),
});

export const stockAdjustSchema = z.discriminatedUnion("mode", [
  restockSchema,
  inventorySchema,
]);
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;

export const saleItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(10_000),
});

export const createSaleSchema = z.object({
  clientId: z.uuid("Identifiant d'encaissement invalide."),
  paymentMethod: z.enum(["CASH", "MOBILE_MONEY"]),
  occurredAt: isoDate.optional(),
  items: z.array(saleItemSchema).min(1, "Le panier est vide.").max(200),
});
export type CreateSaleInput = z.infer<typeof createSaleSchema>;

export const listSalesQuerySchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const settingsSchema = z.object({
  name: nonEmptyName,
});
export type SettingsInput = z.infer<typeof settingsSchema>;
