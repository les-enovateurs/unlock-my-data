import { test, expect } from '@playwright/test';

// The unknown-package page is covered by __tests__/NotAnalysedApp.test.tsx (dev server limit).
test.describe('App lookup by Android package id', () => {
    test('a known package shows its fiche and keeps the URL', async ({ page }) => {
        await page.goto('/app/com.whatsapp');

        await expect(page).toHaveURL(/\/app\/com\.whatsapp\/?$/);
        await expect(page.getByRole('heading', { level: 1, name: /WhatsApp/ })).toBeVisible();
    });

    test('an English tab page opens in place', async ({ page }) => {
        await page.goto('/en/app/com.whatsapp/droits');

        await expect(page.getByRole('heading', { level: 1, name: /WhatsApp/ })).toBeVisible();
    });
});
