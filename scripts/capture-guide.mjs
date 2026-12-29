import { chromium, devices, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { root } from "./process.mjs";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:8080";
const directory = resolve(root, "docs/screenshots");
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const captured = [];

async function capture(page, file, caption) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(directory, file), fullPage: false });
  captured.push({ file, caption, url: page.url() });
  console.log(`${file} — ${caption}`);
}

async function captureStudio(page, file, caption) {
  const studio = page.locator('#aura-studio');
  await studio.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  // Capture la section seule, sans les éléments fixes superposés par Chromium au recadrage.
  const overlay = await page.addStyleTag({content:'header, .skip-link { visibility: hidden !important; }'});
  try {
    await studio.screenshot({path:resolve(directory,file)});
  } finally {
    await overlay.evaluate((element) => element.remove());
  }
  captured.push({file,caption,url:page.url()});
  console.log(`${file} — ${caption}`);
}

async function login(page, email, password) {
  await page.goto("/connexion");
  await page.getByLabel(/e.?mail/i).fill(email);
  await page.getByLabel(/mot de passe/i).fill(password);
  const response = page.waitForResponse(
    (result) =>
      result.url().endsWith("/auth/login") &&
      result.request().method() === "POST",
  );
  await page.getByRole("button", { name: /se connecter/i }).click();
  expect((await response).ok(), "Connexion réelle à l’API").toBeTruthy();
  await page.waitForURL((url) => !url.pathname.includes("connexion"));
}

try {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await capture(page, "01-accueil.png", "Accueil de la boutique AuraFarm");
  const studio = page.locator('#aura-studio');
  await expect(studio.locator('.studio-piece').first()).toBeVisible();
  await studio.getByRole('button', { name: 'Sauge', exact: true }).click();
  await studio.locator('.studio-piece').nth(1).click();
  await expect(studio.locator('.studio-piece').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await captureStudio(page, '11-studio.png', 'Studio interactif, sélection réelle et scène Sauge');

  await page.goto("/catalogue");
  const result = await context.request.get(
    "/api/v1/products?category=bagues&limit=12&sort=price-asc",
  );
  expect(result.ok()).toBeTruthy();
  const catalog = await result.json();
  const product = catalog.items.find((item) =>
    item.variants.some((variant) => variant.availableStock > 0),
  );
  expect(
    product,
    "Une bague du catalogue de démonstration doit être disponible",
  ).toBeTruthy();
  await expect(
    page.locator(`a[href="/bijoux/${product.slug}"]`).first(),
  ).toBeVisible();
  await capture(
    page,
    "02-catalogue.png",
    "Catalogue, recherche, filtres et tri",
  );

  await page.goto(`/bijoux/${product.slug}`);
  await expect(
    page.getByRole("heading", { name: product.name, exact: true }),
  ).toBeVisible();
  const variant = product.variants.find((item) => item.availableStock > 0);
  const label =
    [variant.size, variant.finish].filter(Boolean).join(" · ") ||
    "Taille unique";
  await page
    .getByRole("group", { name: /choisir votre taille/i })
    .getByRole("button", { name: label, exact: true })
    .click();
  await capture(page, "03-produit.png", "Fiche bijou et choix de variante");
  await page.getByRole("button", { name: /ajouter au panier/i }).click();
  await expect(page.getByRole("status")).toContainText(/ajouté/i);
  await page.goto("/panier");
  await expect(
    page.getByText(product.name, { exact: true }).first(),
  ).toBeVisible();
  await capture(page, "04-panier.png", "Panier et estimation de livraison");

  await page.goto("/connexion");
  await expect(
    page.getByRole("button", { name: /se connecter/i }),
  ).toBeVisible();
  await capture(page, "05-connexion.png", "Connexion au compte client");
  await login(page, "camille@aura.local", "AuraClient2026!");
  await page.goto("/commande");
  await expect(
    page.getByRole("button", { name: /continuer vers stripe/i }),
  ).toBeVisible();
  await capture(
    page,
    "06-commande.png",
    "Choix de l’adresse et récapitulatif avant Stripe",
  );
  await page.goto("/compte?onglet=adresses");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Camille",
  );
  await capture(
    page,
    "07-adresses.png",
    "Adresses enregistrées du compte client",
  );

  const adminContext = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 1050 },
  });
  const adminPage = await adminContext.newPage();
  await login(adminPage, "admin@aura.local", "AuraAdmin2026!");
  await adminPage.goto("/admin/produits");
  await expect(adminPage.getByRole("heading", { level: 1 })).toContainText(
    "collection",
  );
  await expect(
    adminPage.getByRole("button", { name: /ajouter un bijou/i }),
  ).toBeVisible();
  await capture(
    adminPage,
    "08-administration.png",
    "Administration des bijoux, variantes et stocks",
  );
  await adminPage
    .getByRole("button", { name: "Modifier", exact: true })
    .first()
    .click();
  await adminPage.locator("#product-editor").scrollIntoViewIfNeeded();
  await capture(
    adminPage,
    "09-edition-produit.png",
    "Modification d’un bijou et gestion de ses variantes",
  );

  const mobileContext = await browser.newContext({
    baseURL,
    ...devices["iPhone 13"],
    defaultBrowserType: "chromium",
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto("/");
  await expect(mobilePage.getByRole("heading", { level: 1 })).toBeVisible();
  await capture(mobilePage, "10-mobile.png", "Accueil sur mobile");
  await captureStudio(mobilePage, '12-studio-mobile.png', 'Studio et grille des bijoux sur mobile');
  await writeFile(
    resolve(directory, "manifest.json"),
    JSON.stringify(
      { generatedAt: new Date().toISOString(), baseURL, captures: captured },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
