import "dotenv/config";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE_URL = process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3100";
const OUTPUT_DIR = path.resolve("docs/screenshots");

async function login(page: Page, email: string) {
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mot de passe").fill("duka1234");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL("**/dashboard");
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const browser = await chromium.launch();

  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "fr-FR",
  });
  const page = await desktop.newPage();

  await page.goto(`${BASE_URL}/`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "landing.png"),
    fullPage: true,
  });

  await login(page, "patron@duka.demo");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "dashboard.png"),
    fullPage: true,
  });

  await page.goto(`${BASE_URL}/products`);
  await page.getByRole("button", { name: "Nouveau produit" }).waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "products.png"),
    fullPage: true,
  });

  await page.goto(`${BASE_URL}/pos`);
  await page.getByRole("button", { name: /Riz parfumé 5 kg/ }).waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "pos.png"),
    fullPage: true,
  });

  await page.goto(`${BASE_URL}/sales`);
  await page.getByRole("link", { name: /Riz parfumé 5 kg/ }).first().waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "sales.png"),
    fullPage: true,
  });

  await page.getByRole("link", { name: /Riz parfumé 5 kg/ }).first().click();
  await page.getByText("Reçu de vente").first().waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUTPUT_DIR, "receipt.png"),
    fullPage: true,
  });

  await desktop.close();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "fr-FR",
    deviceScaleFactor: 2,
  });
  const mobilePage = await mobile.newPage();
  await login(mobilePage, "caisse@duka.demo");
  await mobilePage.goto(`${BASE_URL}/pos`);
  await mobilePage
    .getByRole("button", { name: /Riz parfumé 5 kg/ })
    .waitFor();
  await mobilePage.waitForTimeout(600);
  await mobilePage.screenshot({
    path: path.join(OUTPUT_DIR, "pos-mobile.png"),
    fullPage: true,
  });
  await mobile.close();

  await browser.close();
  console.log(`Captures enregistrées dans ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
