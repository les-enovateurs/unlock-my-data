import { test, expect } from '@playwright/test';

// The unknown-package page is covered by __tests__/NotAnalysedApp.test.tsx (dev server limit).
test.describe('App lookup by Android package id', () => {
    test('a known package opens its fiche', async ({ page }) => {
        await page.goto('/app/com.whatsapp');

        await expect(page).toHaveURL(/\/liste-applications\/whatsapp\/$/);
    });
});
