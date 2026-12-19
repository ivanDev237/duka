import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("encaisse hors ligne puis synchronise la vente au retour du réseau", async ({
  page,
  context,
}) => {
  await login(page, "caisse@duka.demo");

  await page.goto("/pos");
  const riz = page.getByRole("button", { name: /Riz parfumé 5 kg/ });
  await expect(riz).toBeVisible();
  // Stock du jeu de données : 24 - 2 vendus dans la journée = 22.
  await expect(page.getByText("22 en stock").first()).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByText("Mode hors ligne")).toBeVisible();

  await riz.click();
  await expect(page.getByRole("button", { name: "Encaisser" })).toBeEnabled();
  await page.getByRole("button", { name: "Encaisser" }).click();

  await expect(page.getByText(/Vente enregistrée hors ligne/)).toBeVisible();
  await expect(page.getByText("Ventes en attente")).toBeVisible();
  // Le stock local est décrémenté immédiatement.
  await expect(page.getByText("21 en stock").first()).toBeVisible();

  await context.setOffline(false);

  // La synchronisation se déclenche au retour du réseau et vide la file.
  await expect(page.getByText("Ventes en attente")).toBeHidden({
    timeout: 30_000,
  });

  await page.goto("/sales");
  await expect(page.getByText(/1× Riz parfumé 5 kg/)).toBeVisible();
  await expect(page.getByText("7 500 KMF").first()).toBeVisible();
});

test("affiche l'erreur de connexion avec de mauvais identifiants", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("patron@duka.demo");
  await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(
    page.getByText("Email ou mot de passe incorrect."),
  ).toBeVisible();
});
