import { expect, test } from '@playwright/test';
import { skipWelcome } from './helpers';

const LANGUAGES = [
  { lang: 'en', steps: 'CV steps', step: 'Experience', title: 'More action verbs', verbs: ['Coordinated', 'Simplified', 'Welcomed'] },
  { lang: 'fr', steps: 'Étapes du CV', step: 'Expérience', title: 'Plus de verbes d’action', verbs: ['Encadré', 'Conçu', 'Fidélisé'] },
];

for (const { lang, steps, step, title, verbs } of LANGUAGES) {
  test(`action verbs (${lang}): closed at first, opens with the keyboard, fits a phone`, async ({ page }) => {
    await page.goto(`./${lang}/editor`);
    await skipWelcome(page);
    await page.getByRole('navigation', { name: steps }).getByRole('button', { name: step }).click();
    await page.setViewportSize({ width: 390, height: 844 });

    const list = page.getByTestId('action-verbs');
    const summary = list.getByText(title, { exact: true });
    await expect(summary).toBeVisible();
    await expect(list.getByText(verbs[0])).toBeHidden();

    await summary.focus();
    await page.keyboard.press('Enter');
    for (const verb of verbs) await expect(list.getByText(verb)).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
