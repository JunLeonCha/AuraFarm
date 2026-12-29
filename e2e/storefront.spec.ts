import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

type Product = {
  id: string;
  slug: string;
  name: string;
  variants: { id: string; availableStock: number; isActive: boolean }[];
};

async function availableProduct(request: APIRequestContext): Promise<Product> {
  const response = await request.get("/api/v1/products?limit=24");
  expect(
    response.ok(),
    "Le vrai catalogue API doit être accessible",
  ).toBeTruthy();
  const catalog = (await response.json()) as { items: Product[] };
  const product = catalog.items.find(
    (item) =>
      item.variants[0]?.isActive && item.variants[0]?.availableStock > 1,
  );
  expect(product, "Le seed doit contenir un bijou disponible").toBeDefined();
  return product!;
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel(/e.?mail/i).fill(email);
  await page.getByLabel(/mot de passe/i).fill(password);
  const response = page.waitForResponse(
    (result) =>
      result.url().endsWith("/auth/login") &&
      result.request().method() === "POST",
  );
  await page.getByRole("button", { name: /se connecter/i }).click();
  const result = await response;
  expect(result.ok()).toBeTruthy();
  await expect(page).not.toHaveURL(/\/connexion(?:\?|$)/);
  return (await result.json()) as { accessToken: string };
}

test("catalogue réel, filtres dans l’URL et résultat vide explicite", async ({
  page,
  request,
}) => {
  const product = await availableProduct(request);
  await page.goto("/catalogue");
  await expect(
    page.locator(`a[href="/bijoux/${product.slug}"]`).first(),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Rechercher un bijou" })
    .fill("aucun-bijou-inexistant-286431");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(
    page.getByText(/aucun bijou|aucun résultat|aucun produit/i).first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/(?:q|search)=aucun-bijou-inexistant-286431/);
});

test("panier visiteur persistant, fusion à la connexion et restauration de session", async ({
  page,
  request,
}) => {
  const product = await availableProduct(request);
  const email = `e2e-${test.info().project.name}-${Date.now()}@aura.local`;
  const password = "AuraE2eClient2026!";
  const registration = await request.post("/api/v1/auth/register", {
    data: { email, password, firstName: "Alex", lastName: "Test" },
  });
  expect(registration.ok()).toBeTruthy();

  await page.goto(`/bijoux/${product.slug}`);
  await expect(
    page.getByRole("heading", { name: product.name, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /ajouter au panier/i }).click();
  await page.goto("/panier");
  await expect(
    page.getByText(product.name, { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText(product.name, { exact: true }).first(),
  ).toBeVisible();

  const session = await login(page, email, password);
  await page.goto("/panier");
  await expect(
    page.getByText(product.name, { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/compte?onglet=profil");
  await expect(page.getByText(email).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(email).first()).toBeVisible();
  const localStorageKeys = await page.evaluate(() => Object.keys(localStorage));
  expect(
    localStorageKeys.filter((key) =>
      /access.?token|refresh.?token|jwt/i.test(key),
    ),
  ).toEqual([]);
  const storedValues = await page.evaluate(() => Object.values(localStorage));
  expect(
    storedValues.some((value) => value.includes(session.accessToken)),
  ).toBe(false);
  const cookie = (await page.context().cookies()).find(
    (item) => item.name === "aura_refresh",
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
});

test("connexion incorrecte : erreur affichée et route privée inaccessible", async ({
  page,
}) => {
  await page.goto("/connexion");
  await page.getByLabel(/e.?mail/i).fill("camille@aura.local");
  await page.getByLabel(/mot de passe/i).fill("UnMauvaisMotDePasse2026!");
  await page.getByRole("button", { name: /se connecter/i }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/connexion/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/connexion/);
});

test("administrateur : connexion et accès aux écrans de gestion", async ({
  page,
}) => {
  await login(page, "admin@aura.local", "AuraAdmin2026!");
  await page.goto("/admin");
  await expect(
    page
      .getByRole("heading", {
        name: /chaque détail|tableau de bord|administration|atelier/i,
      })
      .first(),
  ).toBeVisible();
  await page.goto("/admin/produits");
  await expect(
    page
      .getByRole("heading", { name: /produits|catalogue|collection/i })
      .first(),
  ).toBeVisible();
  await page.goto("/admin/commandes");
  await expect(
    page.getByRole("heading", { name: /commandes/i }).first(),
  ).toBeVisible();
});

test("responsive et page inexistante : contenu lisible sans débordement horizontal", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const dimensions = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(dimensions.contentWidth).toBeLessThanOrEqual(
    dimensions.viewportWidth + 1,
  );
  await page.goto("/cette-page-nexiste-pas");
  await expect(page.getByText(/introuvable|404/i).first()).toBeVisible();
});

