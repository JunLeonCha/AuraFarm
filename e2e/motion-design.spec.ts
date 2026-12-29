import { expect, test, type Locator, type Page } from '@playwright/test';

type StudioProduct = {
  id: string;
  slug: string;
  name: string;
  variants: {
    id: string;
    size?: string | null;
    finish?: string | null;
    availableStock: number;
    isActive: boolean;
  }[];
};

async function openStudio(page: Page) {
  const studio = page.locator('app-aura-studio');
  await expect(studio.getByRole('button', { name: /^Composer avec / }).first()).toBeVisible();
  await studio.scrollIntoViewIfNeeded();
  return studio;
}

async function transformOf(element: Locator) {
  return element.evaluate((node) => getComputedStyle(node).transform);
}

async function settledTransform(element: Locator) {
  let previous = '';
  let unchanged = 0;
  await expect.poll(async () => {
    const current = await transformOf(element);
    unchanged = current === previous ? unchanged + 1 : 0;
    previous = current;
    return unchanged;
  }, { intervals: [150], timeout: 5_000 }).toBeGreaterThanOrEqual(2);
  return previous;
}

test('la direction du hero change réellement son image et ouvre le studio', async ({ page }) => {
  await page.goto('/');
  const image = page.locator('.hero-primary-media img');
  await expect(image).toBeVisible();
  const initialSource = await image.getAttribute('src');
  const initialDescription = await image.getAttribute('alt');
  const freeGesture = page.getByRole('button', { name: 'Geste libre', exact: true });
  await freeGesture.click();
  await expect(freeGesture).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Lumière brute', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect(image).not.toHaveAttribute('src', initialSource!);
  await expect(image).not.toHaveAttribute('alt', initialDescription!);
  await page.getByRole('link', { name: /entrer dans le studio/i }).click();
  await expect(page.locator('#studio')).toBeInViewport();
  await expect(page.locator('#studio')).toBeFocused();
  await openStudio(page);
});

test('le studio compose un vrai produit et ajoute la variante choisie au panier', async ({ page, request }) => {
  const response = await request.get('/api/v1/products?limit=8&sort=recent');
  expect(response.ok(), 'Le studio utilise les produits de la vraie API').toBeTruthy();
  const { items } = await response.json() as { items: StudioProduct[] };
  const eligible = items.filter((product) => product.variants.some(
    (variant) => variant.isActive && variant.availableStock > 0,
  ));
  expect(eligible.length, 'Le seed doit fournir plusieurs compositions possibles').toBeGreaterThan(1);
  const product = eligible[eligible.length - 1]!;
  const variants = product.variants.filter((variant) => variant.isActive && variant.availableStock > 0);
  const variant = variants[variants.length - 1]!;

  await page.goto('/');
  const studio = await openStudio(page);
  const productButton = studio.getByRole('button', { name: `Composer avec ${product.name}`, exact: true });
  await productButton.click();
  await expect(productButton).toHaveAttribute('aria-pressed', 'true');
  const scene = studio.getByRole('group', { name: 'Fond de scène' });
  await scene.getByRole('button', { name: 'Sauge', exact: true }).click();
  await expect(scene.getByRole('button', { name: 'Sauge', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(scene.getByRole('button', { name: 'Sable', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await studio.getByLabel('Votre variante', { exact: true }).selectOption(variant.id);
  await studio.getByRole('button', { name: 'Ajouter au panier', exact: true }).click();
  await expect(studio.getByRole('status').filter({ hasText: product.name })).toContainText(product.name);
  await expect(page.getByRole('link', { name: 'Panier, 1 article(s)', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Panier, 1 article(s)', exact: true }).click();
  await expect(page).toHaveURL(/\/panier$/);
  const line = page.locator('.cart-line').filter({ hasText: product.name });
  await expect(line).toHaveCount(1);
  if (variant.size) await expect(line).toContainText(variant.size);
  if (variant.finish) await expect(line).toContainText(variant.finish);
  await page.reload();
  await expect(page.locator('.cart-line').filter({ hasText: product.name })).toBeVisible();
  const storedVariants = await page.evaluate(() => {
    const lines = JSON.parse(localStorage.getItem('aura-guest-cart') || '[]') as { variantId: string }[];
    return lines.map((item) => item.variantId);
  });
  expect(storedVariants).toEqual([variant.id]);
});

test('la composition se tourne au clavier et le glisser reste borné', async ({ page, isMobile }) => {
  await page.goto('/');
  const studio = await openStudio(page);
  const rotation = studio.getByRole('slider', { name: 'Tourner la composition', exact: true });
  await rotation.focus();
  await rotation.press('Home');
  await expect(rotation).toHaveValue('-24');
  await rotation.press('ArrowRight');
  await expect(rotation).toHaveValue('-23');
  await rotation.press('End');
  await expect(rotation).toHaveValue('24');

  if (!isMobile) {
    const stage = studio.getByRole('group', { name: 'Composition du bijou', exact: true });
    await stage.scrollIntoViewIfNeeded();
    const box = await stage.boundingBox();
    expect(box).not.toBeNull();
    const x = box!.x + box!.width / 2;
    const y = box!.y + box!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - box!.width, y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => Number(await rotation.inputValue())).not.toBe(24);
    const value = Number(await rotation.inputValue());
    expect(value).toBeGreaterThanOrEqual(-24);
    expect(value).toBeLessThanOrEqual(24);
  } else {
    const stage = studio.getByRole('group', { name: 'Composition du bijou', exact: true });
    await stage.scrollIntoViewIfNeeded();
    const box = await stage.boundingBox();
    expect(box).not.toBeNull();
    const viewport = page.viewportSize()!;
    const x = box!.x + box!.width / 2;
    const y = Math.min(viewport.height - 100, box!.y + box!.height / 2);
    const initialScroll = await page.evaluate(() => window.scrollY);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x, y }],
    });
    for (let step = 1; step <= 6; step++) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove', touchPoints: [{ x, y: y - step * 30 }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(initialScroll + 40);
    expect(Number(await rotation.inputValue())).toBe(24);
  }
});

test('le scroll anime la composition du hero lorsque le mouvement est autorisé', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const composition = page.locator('.hero-visual');
  await expect(composition).toBeVisible();
  const initial = await settledTransform(composition);
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect.poll(() => transformOf(composition)).not.toBe(initial);
  const moved = await settledTransform(composition);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => transformOf(composition)).not.toBe(moved);
});

test('le mouvement réduit initial garde les contenus et choix disponibles sans parallax', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const composition = page.locator('.hero-visual');
  const initial = await settledTransform(composition);
  await page.evaluate(() => window.scrollTo(0, 300));
  await settledTransform(composition);
  await expect(composition).toHaveCSS('transform', initial);
  await page.getByRole('button', { name: 'Geste libre', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Geste libre', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const studio = await openStudio(page);
  await studio.getByRole('button', { name: 'Papier', exact: true }).click();
  await expect(studio.getByRole('button', { name: 'Papier', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(studio.getByRole('button', { name: 'Ajouter au panier', exact: true })).toBeVisible();
});

test('activer le mouvement réduit pendant la visite arrête le parallax et conserve le studio', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const composition = page.locator('.hero-visual');
  const initial = await settledTransform(composition);
  await page.evaluate(() => window.scrollTo(0, 250));
  await expect.poll(() => transformOf(composition)).not.toBe(initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const stopped = await settledTransform(composition);
  await page.evaluate(() => window.scrollTo(0, 450));
  await settledTransform(composition);
  await expect(composition).toHaveCSS('transform', stopped);
  const studio = await openStudio(page);
  await studio.getByRole('button', { name: 'Sauge', exact: true }).click();
  await expect(studio.getByRole('button', { name: 'Sauge', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: /^Panier,/ }).click();
  await expect(page).toHaveURL(/\/panier$/);
  expect(errors).toEqual([]);
});

test('la navigation depuis le pied de page remet en haut et le retour restaure la position', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('app-home')).toHaveAttribute('data-motion', 'reduced');
  const catalogLink = page.locator('footer').getByRole('link', { name: 'Tous les bijoux', exact: true });
  await catalogLink.scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => window.scrollY);
  expect(position).toBeGreaterThan(500);
  await catalogLink.click();
  await expect(page).toHaveURL(/\/catalogue$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate((savedPosition) => Math.abs(window.scrollY - savedPosition), position)).toBeLessThan(100);
});

test('la recherche navbar cible le champ et le menu mobile ferme à la navigation', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Rechercher un bijou', exact: true }).click();
  await expect(page).toHaveURL(/\/catalogue#search$/);
  await expect(page.getByRole('searchbox', { name: 'Rechercher un bijou', exact: true })).toBeInViewport();
  if (isMobile) {
    await page.evaluate(() => window.scrollTo(0, 0));
    const menu = page.getByRole('button', { name: /menu/i });
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('link', { name: /^Panier,/ }).click();
    await expect(page).toHaveURL(/\/panier$/);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }
});

test('les compositions restent lisibles de 320 à 1440 pixels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await openStudio(page);
    const dimensions = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(dimensions.content, `Débordement horizontal à ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    const brand = await page.locator('header a.brand').boundingBox();
    const actions = await page.locator('.header-actions').boundingBox();
    expect(brand).not.toBeNull();
    expect(actions).not.toBeNull();
    expect(brand!.x + brand!.width, `Logo et actions distincts à ${width}px`).toBeLessThanOrEqual(actions!.x + 1);
  }
});
