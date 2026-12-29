import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root } from './process.mjs';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:8080';
const directory = resolve(root, 'docs/videos');
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL,
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: directory, size: { width: 1440, height: 900 } },
});
const page = await context.newPage();
const video = page.video();
try {
  await page.goto('/');
  await expect(page.locator('.studio-piece').first()).toBeVisible();
  await page.waitForTimeout(1500);
  const image = await page.locator('.hero-primary').boundingBox();
  if (image) {
    await page.mouse.move(image.x + image.width / 2, image.y + image.height / 2);
    await page.mouse.move(image.x + image.width * .8, image.y + image.height * .4, { steps: 25 });
  }
  await page.getByRole('button', { name: 'Geste libre', exact: true }).click();
  await page.waitForTimeout(1000);
  await page.getByRole('link', { name: 'Entrer dans le studio', exact: true }).click();
  await page.waitForTimeout(1300);
  const studio = page.locator('#aura-studio');
  await studio.getByRole('button', { name: 'Sauge', exact: true }).click();
  await page.waitForTimeout(900);
  await studio.locator('.studio-piece').nth(1).click();
  await page.waitForTimeout(900);
  await studio.locator('.studio-piece').last().click();
  await page.waitForTimeout(900);
  const stage = studio.locator('.studio-stage');
  await stage.scrollIntoViewIfNeeded();
  const box = await stage.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * .45, box.y + box.height * .5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .8, box.y + box.height * .5, { steps: 30 });
    await page.waitForTimeout(500);
    await page.mouse.move(box.x + box.width * .25, box.y + box.height * .5, { steps: 30 });
    await page.mouse.up();
  }
  await studio.getByRole('button', { name: 'Ajouter au panier', exact: true }).click();
  await expect(studio.locator('.studio-feedback')).toContainText('ajouté');
  await page.waitForTimeout(1300);
  await studio.getByRole('link', { name: /Voir mon panier/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('panier');
  await page.waitForTimeout(1800);
} finally {
  await context.close();
  await video.saveAs(resolve(directory, 'aurafarm-interactions.webm'));
  await video.delete();
  await browser.close();
}
await writeFile(resolve(directory, 'manifest.json'), JSON.stringify({
  capturedAt: new Date().toISOString(), baseURL,
  file: 'aurafarm-interactions.webm',
  steps: ['Parallaxe du visuel', 'Changement de photographie', 'Entrée dans le studio',
    'Choix du décor et du bijou', 'Rotation au glisser', 'Ajout réel au panier'],
}, null, 2) + '\n');
console.log('docs/videos/aurafarm-interactions.webm — interaction réelle enregistrée');
