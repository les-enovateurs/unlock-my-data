import { test, expect } from '@playwright/test';

test.describe('Comparatif Page', () => {
    test('compares two services without picking a winner', async ({ page }) => {
        await page.goto('/comparer?services=whatsapp,telegram');

        await expect(page.getByRole('heading', { name: /Comparer les services/i })).toBeVisible();
        await expect(page.getByRole('heading', { name: /^WhatsApp$/i })).toBeVisible();
        await expect(page.getByRole('heading', { name: /^Telegram$/i })).toBeVisible();
        await expect(page.getByText('Pas évident à départager')).toBeVisible();
        await expect(page.getByText(/respecte davantage vos données|Plus respectueux/)).toHaveCount(0);
    });

    test('shows where data goes and lets people give their opinion on alternatives', async ({ page }) => {
        await page.goto('/comparer?services=fnac,amazon');

        await expect(page.getByRole('heading', { name: /^Amazon$/i })).toBeVisible();
        await expect(page.getByText('Pays où partent les données')).toBeVisible();
        await expect(page.getByRole('button', { name: /Pertinente : Leboncoin/ })).toBeVisible();
        await expect(page.getByRole('link', { name: /Voir la fiche/ })).toHaveCount(2);
    });
});
