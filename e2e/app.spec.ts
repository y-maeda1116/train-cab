import { expect, test, type Locator, type Page } from '@playwright/test';

const SCREENS = {
  'スマホ 横': { width: 844, height: 390 },
  'スマホ 縦': { width: 390, height: 844 },
  '小さいスマホ 横': { width: 568, height: 320 },
  '小さいスマホ 縦': { width: 320, height: 568 },
  'タブレット 横': { width: 1180, height: 820 },
  'タブレット 縦': { width: 820, height: 1180 },
} as const;

test.use({ hasTouch: true, isMobile: true, viewport: SCREENS['スマホ 横'] });

const lever = (page: Page): Locator => page.getByRole('slider', { name: 'レバー' });
const horn = (page: Page): Locator => page.getByRole('button', { name: 'けいてき' });
const home = (page: Page): Locator => page.getByRole('button', { name: 'はじめに もどる' });
const sound = (page: Page): Locator => page.getByRole('button', { name: 'おとの おおきさ' });

const speed = async (page: Page): Promise<number> =>
  Number(await page.getByRole('meter', { name: 'はやさ' }).getAttribute('aria-valuenow'));

type Mode = 'うんてん' | 'えきに とまる';

/** 開いて、モードを選ぶ */
async function open(page: Page, mode: Mode = 'うんてん'): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: mode }).tap();
}

async function boxOf(target: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await target.boundingBox();
  if (!box) throw new Error('画面に出ていません');
  return box;
}

/** レバーの、下から at（0〜1）の高さの所 */
async function leverPoint(page: Page, at: number): Promise<{ x: number; y: number }> {
  const box = await boxOf(lever(page));
  return { x: box.x + box.width / 2, y: box.y + box.height * (1 - at) };
}

async function tapLever(page: Page, at: number): Promise<void> {
  const { x, y } = await leverPoint(page, at);
  await page.touchscreen.tap(x, y);
}

for (const [name, viewport] of Object.entries(SCREENS)) {
  test.describe(name, () => {
    test.use({ viewport });

    test('ボタンが大きく、画面からはみ出さず、重ならない', async ({ page }) => {
      await open(page);
      const boxes = [await boxOf(lever(page)), await boxOf(horn(page)), await boxOf(sound(page)), await boxOf(home(page))];
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
      }
    });

    test('音の大きさのボタンが大きく、画面からはみ出さず、重ならない', async ({ page }) => {
      await open(page);
      await sound(page).tap();
      const levels = page.getByRole('group', { name: 'おとの おおきさ' }).getByRole('button');
      await expect(levels).toHaveCount(4);
      let right = 0;
      for (const level of await levels.all()) {
        const box = await boxOf(level);
        expect(box.x).toBeGreaterThanOrEqual(right);
        right = box.x + box.width;
        expect(right).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      }
    });

    test('モードを選ぶボタンが大きく、画面からはみ出さず、重ならない', async ({ page }) => {
      await page.goto('./');
      const first = await boxOf(page.getByRole('button', { name: 'うんてん' }));
      const second = await boxOf(page.getByRole('button', { name: 'えきに とまる' }));
      for (const box of [first, second]) {
        expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(110);
      }
      expect(first.x + first.width <= second.x || first.y + first.height <= second.y).toBe(true);
    });

    test('レバーを触ると走り出し、もう一度押すと止まる', async ({ page }) => {
      await open(page);
      expect(await speed(page)).toBe(0);

      await tapLever(page, 0.14);
      await expect.poll(() => speed(page)).toBeGreaterThan(10);

      // つまみは「すすむ」の側へ動いている
      await tapLever(page, 0.14 + 0.72 * 0.7);
      await expect.poll(() => speed(page)).toBe(0);
    });
  });
}

/** 2 枚の写真で、色がはっきり違う点の割合（0〜1） */
async function difference(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async (sources) => {
      const pixels = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = 200;
          canvas.height = 100;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('写真を読めません');
          context.drawImage(image, 0, 0, 200, 100);
          return context.getImageData(0, 0, 200, 100).data;
        }),
      );
      const [first, second] = pixels;
      if (!first || !second) throw new Error('写真が足りません');
      const changed = first.filter((value, i) => Math.abs(value - (second[i] ?? 0)) > 24).length;
      return changed / first.length;
    },
    [a.toString('base64'), b.toString('base64')],
  );
}

test('走ると景色が流れ、止まっている間は動かない', async ({ page }) => {
  // 窓に重なる「上へ」の合図の動きを止めて、景色だけを比べる
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const view = page.locator('.window');
  await page.waitForTimeout(300);
  const before = await view.screenshot();
  await page.waitForTimeout(500);
  expect(await difference(page, before, await view.screenshot())).toBeLessThan(0.03);

  await tapLever(page, 0.9);
  await expect.poll(() => speed(page)).toBeGreaterThan(30);
  const running = await view.screenshot();
  await page.waitForTimeout(500);
  expect(await difference(page, running, await view.screenshot())).toBeGreaterThan(0.05);
});

test('レバーを持ったまま、別の指や手のひらが当たっても、レバーは動かない', async ({ page }) => {
  await open(page);
  const client = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const first = { ...(await leverPoint(page, 0.8)), id: 1 };
  const palm = { ...(await leverPoint(page, 0.1)), id: 2 };
  const hornBox = await boxOf(horn(page));
  const onHorn = { x: hornBox.x + hornBox.width / 2, y: hornBox.y + hornBox.height / 2, id: 3 };

  await touch('touchStart', [first]);
  const value = await lever(page).getAttribute('aria-valuenow');
  expect(Number(value)).toBeGreaterThan(50);

  await touch('touchStart', [first, palm]);
  await touch('touchStart', [first, palm, onHorn]);
  await expect(horn(page)).toHaveClass(/held/);
  await touch('touchMove', [first, { ...palm, y: palm.y - 30 }, onHorn]);
  await expect(lever(page)).toHaveAttribute('aria-valuenow', value ?? '');

  await touch('touchEnd', []);
  await expect(horn(page)).not.toHaveClass(/held/);
  await expect(lever(page)).toHaveAttribute('aria-valuenow', value ?? '');
});

test('エラーと CSP 違反が無く、外部と通信しない', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const outside: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL ?? '')) outside.push(request.url());
  });

  await open(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await tapLever(page, 0.9);
  await horn(page).tap();
  await sound(page).tap();
  await page.getByRole('button', { name: 'おとを けす' }).tap();
  await expect(page.getByRole('button', { name: 'おとを けす' })).toBeHidden();
  await expect.poll(() => speed(page)).toBeGreaterThan(10);

  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

test('電波がなくても、開き直して遊べる', async ({ page, context }) => {
  await open(page);
  // Service Worker がページを制御し、事前キャッシュが終わるまで待つ
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'うんてん' }).tap();

  await tapLever(page, 0.9);
  await expect.poll(() => speed(page)).toBeGreaterThan(10);
});

test('えきにとまる: レバーを上げたままでも駅に着き、ドアが開いて、また出発できる', async ({ page }) => {
  // 駅まで走るので、描くのが遅い環境では時間がかかる
  test.setTimeout(150_000);
  await open(page, 'えきに とまる');
  await expect(page.getByText('つぎは まちのえき')).toBeVisible();

  await tapLever(page, 0.95);
  await expect(page.getByText('とうちゃく')).toBeVisible({ timeout: 90_000 });
  expect(await speed(page)).toBe(0);
  await expect(lever(page)).toHaveAttribute('aria-valuenow', '0');

  await expect(page.getByText('でんしゃが でるよ')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('つぎは もりのえき')).toBeVisible({ timeout: 30_000 });
  await tapLever(page, 0.95);
  await expect.poll(() => speed(page)).toBeGreaterThan(5);
});

test('はじめに戻って、別のモードを選べる', async ({ page }) => {
  await open(page);
  await tapLever(page, 0.9);
  await expect.poll(() => speed(page)).toBeGreaterThan(10);

  await home(page).tap();
  await page.getByRole('button', { name: 'えきに とまる' }).tap();
  await expect(page.getByText('つぎは まちのえき')).toBeVisible();
  await expect.poll(() => speed(page)).toBe(0);
});
