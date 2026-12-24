import { expect, test } from '@playwright/test';
import { skipWelcome } from './helpers';

// Keys sent with no delay, right after the previous field: no character may be lost.
test('fast typing keeps every character', async ({ page }) => {
  await page.goto('./en/editor');
  await skipWelcome(page);
  const fields: Array<[string, string]> = [
    ['fullName', 'Priya Nandakumar'],
    ['headline', 'Data analyst'],
    ['email', 'priya.test@example.com'],
    ['phone', '+1 555 0100'],
    ['location', 'Toronto, Canada'],
  ];
  for (let round = 0; round < 4; round++) {
    await page.locator('input[name=fullName]').click();
    for (const [i, [, text]] of fields.entries()) {
      if (i > 0) await page.keyboard.press('Tab');
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type(`${text} ${round}`);
    }
    for (const [name, text] of fields) await expect(page.locator(`input[name=${name}]`)).toHaveValue(`${text} ${round}`);
  }
});
