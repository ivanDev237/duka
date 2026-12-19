import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("le propriétaire crée un produit puis réapprovisionne son stock", async ({
  page,
}) => {
  await login(page, "patron@duka.demo");
  await page.goto("/products");

  const sku = `E2E-${Date.now().toString().slice(-6)}`;
  await page.getByRole("button", { name: "Nouveau produit" }).click();
  await page.getByLabel("Nom du produit").fill(`Produit ${sku}`);
  await page.getByLabel("SKU").fill(sku);
  await page.getByLabel(/Prix/).fill("1234");
  await page.getByLabel(/Seuil d'alerte/).fill("5");
  await page.getByLabel("Stock initial").fill("3");
  await page.getByRole("button", { name: "Créer le produit" }).click();

  const row = page.locator("tr", { hasText: sku });
  await expect(row).toBeVisible();
  await expect(row.getByText("Alerte")).toBeVisible();

  await row.getByRole("button", { name: /Stock/ }).click();
  await page.getByLabel("Quantité à ajouter").fill("10");
  await page.getByRole("button", { name: "Valider" }).click();

  await expect(row.getByText("OK")).toBeVisible();
  await expect(row.getByText("13", { exact: true })).toBeVisible();
});

test("un caissier consulte le catalogue sans pouvoir le modifier", async ({
  page,
}) => {
  await login(page, "caisse@duka.demo");
  await page.goto("/products");

  await expect(page.getByText("Consultation seule — rôle caissier")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Nouveau produit" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Modifier/ })).toHaveCount(0);
});

test("une boutique ne voit pas les produits d'une autre boutique", async ({
  page,
}) => {
  await login(page, "patron2@duka.demo");
  await page.goto("/products");

  await expect(page.getByText("Farine de manioc 1 kg")).toBeVisible();
  await expect(page.getByText("Riz parfumé 5 kg")).toHaveCount(0);
});
