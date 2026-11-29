import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Manifest } from '../../shared/manifest';

const manifest: Manifest = JSON.parse(readFileSync('fixture-public/manifest.json', 'utf8'));
const march = manifest.sketches.filter(s => s.date.startsWith('2026-03'));

type Pt = { x: number; y: number } | null;
const screenOf = (page: Page, t: { month?: string; id?: string }) =>
  page.evaluate(t => (window as unknown as { __wall: { screenOf(t: object): Pt } }).__wall.screenOf(t), t);

async function ready(page: Page, path = '/') {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(path);
  await page.waitForFunction(() => '__wall' in window);
  await page.waitForTimeout(300);
  return errors;
}

test('walks timeline → month → sketch and back', async ({ page }) => {
  const errors = await ready(page);
  await expect(page.locator('#stage')).toBeVisible();

  // walk right with the arrow keys until March's name is on screen, then click it
  const width = page.viewportSize()!.width;
  let p = await screenOf(page, { month: '2026-03' });
  for (let i = 0; i < 12 && !(p && p.x > 20 && p.x < width - 20); i++) {
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
    p = await screenOf(page, { month: '2026-03' });
  }
  await page.mouse.click(p!.x, p!.y);
  await expect(page).toHaveURL(/#2026-03$/);
  await expect(page.locator('#mCount')).toContainText(`${march.length}`);
  await expect(page.locator('#mSay')).toHaveText(`march 2026, ${march.length} sketches`);

  // click the first sketch in the month grid
  await page.waitForTimeout(200);
  p = await screenOf(page, { id: march[0].id });
  await page.mouse.click(p!.x, p!.y);
  await expect(page).toHaveURL(new RegExp(`#2026-03-${march[0].id}$`));
  const img = page.locator('#vImg');
  await expect(img).toHaveAttribute('src', `img/f/${march[0].id}.webp`);
  await expect(img).toHaveAttribute('alt', march[0].title);
  await expect(page.locator('#vPos')).toContainText(`1 of ${march.length}`);

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#2026-03$/);
  await expect(page.locator('#viewer')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mpanel')).toBeHidden();
  await expect(page).toHaveURL(/\/$/); // no stray #
  await page.goBack();
  await expect(page).toHaveURL(/#2026-03$/);
  await expect(page.locator('#mpanel')).toBeVisible();
  expect(errors).toEqual([]);
});

test('back from a sketch goes to the month, however many sketches were stepped through', async ({ page }) => {
  await ready(page);
  await page.goto(`/#2026-03-${march[0].id}`);
  await expect(page.locator('#viewer')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`#2026-03-${march[2].id}$`));
  await page.goBack();
  await expect(page).toHaveURL(/#$|\/$/);
});

test('click the art to zoom, click around it to go back to the month', async ({ page }) => {
  const errors = await ready(page);
  await page.goto(`/#2026-03-${march[0].id}`);
  const stage = page.locator('#vStage');
  await expect(page.locator('#viewer')).toBeVisible();
  await page.waitForTimeout(400); // open animation
  const art = (await page.locator('#vImg').boundingBox())!;
  await page.mouse.click(art.x + art.width / 2, art.y + art.height / 2);
  await expect(stage).toHaveClass(/zoomed/);
  await page.mouse.click(art.x + art.width / 2, art.y + art.height / 2);
  await expect(stage).not.toHaveClass(/zoomed/);
  const box = (await stage.boundingBox())!;
  await page.mouse.click(box.x + 8, box.y + 8);
  await expect(page).toHaveURL(/#2026-03$/);
  await expect(page.locator('#viewer')).toBeHidden();
  expect(errors).toEqual([]);
});

test('month to month replaces history too', async ({ page }) => {
  await ready(page);
  await page.goto('/#2026-03');
  await expect(page.locator('#mpanel')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#2026-04$/);
  await page.goBack();
  await expect(page).toHaveURL(/#$|\/$/);
});

test('Enter opens the month nearest the middle of the screen', async ({ page }) => {
  await ready(page);
  await page.locator('#stage').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\d{4}-\d{2}$/);
  await expect(page.locator('#mpanel')).toBeVisible();
});

test('focus stays inside the open viewer', async ({ page }) => {
  await ready(page, `/#2026-03-${march[0].id}`);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#viewer'))).toBe(true);
  }
});

test('a shared sketch link opens straight on the sketch', async ({ page }) => {
  await ready(page, `/#2026-03-${march[2].id}`);
  await expect(page.locator('#viewer')).toBeVisible();
  await expect(page.locator('#vTitle')).toHaveText(march[2].title);
});

test('a stale sketch link falls back to its month', async ({ page }) => {
  await ready(page, '/#2026-03-deadbeef');
  await expect(page).toHaveURL(/#2026-03$/);
  await expect(page.locator('#mpanel')).toBeVisible();
});

test('the page never scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/#2026-03', `/#2026-03-${march[0].id}`]) {
    await ready(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('activity is on screen from the start and opens a month', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#stats')).toBeVisible();
  await expect(page.locator('#stats')).toContainText(`${manifest.sketches.length} sketches`);
  await expect(page.locator('#bActivity')).toHaveCount(0);
  await page.locator('#heatMonths button:not([disabled])').last().click();
  await expect(page).toHaveURL(/#2026-04$/);
});

test('the bar starts on the newest week', async ({ page }) => {
  await ready(page);
  const atEnd = await page.locator('#heatWrap').evaluate(el => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
  expect(atEnd).toBe(true);
});

test('month card and bar never overlap', async ({ page }) => {
  await ready(page, '/#2026-03');
  const gap = () => page.evaluate(() => document.getElementById('strip')!.getBoundingClientRect().top - document.getElementById('mpanel')!.getBoundingClientRect().bottom);
  expect(await gap()).toBeGreaterThanOrEqual(0);
  await page.setViewportSize({ width: 700, height: 700 });
  await page.waitForTimeout(200);
  expect(await gap()).toBeGreaterThanOrEqual(0);
});

test('an empty wall says so instead of breaking', async ({ page }) => {
  const errors = await ready(page, 'http://localhost:4174/');
  await expect(page.locator('#emptyNote')).toBeVisible();
  await expect(page.locator('#emptyNote')).toHaveText(/Nothing pinned up yet/);
  await expect(page.locator('#stats')).toContainText('0 sketches');
  expect(errors).toEqual([]);
});

test('only the art and the timeline: no title card, About or motion button', async ({ page }) => {
  await ready(page);
  for (const sel of ['#bAbout', '#bMotion', '.brand']) await expect(page.locator(sel)).toHaveCount(0);
  await expect(page.locator('#emptyNote')).toBeHidden();
});

const detail = (page: Page, id: string) =>
  page.evaluate(id => (window as unknown as { __wall: { detail(id: string): { scale: number; src: string } | null } }).__wall.detail(id), id);

test('pointing at a sketch on the wall enlarges it with the full image, click opens it', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'mouse only');
  await ready(page);
  const id = manifest.sketches[0].id, p = (await screenOf(page, { id }))!;
  await page.mouse.move(p.x, p.y);
  await expect.poll(async () => (await detail(page, id))!.scale).toBeGreaterThan(2);
  await expect.poll(async () => (await detail(page, id))!.src).toContain(`img/f/${id}.webp`);
  await page.mouse.click(p.x, p.y);
  await expect(page).toHaveURL(new RegExp(`-${id}$`));
});

test('on a phone, the first tap peeks and the second opens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await ready(page);
  const id = manifest.sketches[0].id, p = (await screenOf(page, { id }))!;
  await page.touchscreen.tap(p.x, p.y);
  await expect.poll(async () => (await detail(page, id))!.scale).toBeGreaterThan(2);
  await expect(page).not.toHaveURL(/#/);
  await page.touchscreen.tap(p.x, p.y);
  await expect(page).toHaveURL(new RegExp(`-${id}$`));
});

test('if the sketch list fails to load, the page says so instead of staying blank', async ({ page }) => {
  await page.route('**/manifest.json', r => r.fulfill({ status: 500, body: '' }));
  await page.goto('/');
  await expect(page.locator('#emptyNote')).toBeVisible();
  await expect(page.locator('#emptyNote')).toContainText('could not load');
});
