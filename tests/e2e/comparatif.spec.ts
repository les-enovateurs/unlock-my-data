import { test, expect } from '@playwright/test';

test.describe('Comparatif Page - Verdict', () => {
    test('should compare two services and surface a clear verdict', async ({ page }) => {
        await page.goto('/comparer?services=whatsapp,telegram');

        await expect(page.getByRole('heading', { name: /Comparer les services/i })).toBeVisible();
        await expect(page.getByRole('heading', { name: /^WhatsApp$/i })).toBeVisible();
        await expect(page.getByRole('heading', { name: /^Telegram$/i })).toBeVisible();

        // A verdict is shown: either a winner banner or an explicit tie.
        await expect(page.locator('text=/respecte davantage vos données|Match nul|Pas de gagnant/i').first()).toBeVisible();
    });

    test('never tells people to leave Fnac for Amazon', async ({ page }) => {
        await page.goto('/comparer?services=fnac,amazon');

        await expect(page.getByRole('heading', { name: /^Amazon$/i })).toBeVisible();
        await expect(page.getByText('Amazon respecte davantage vos données')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Quitter Fnac' })).toHaveCount(0);
        await expect(page.getByText('Fnac respecte davantage vos données')).toBeVisible();
        await expect(page.getByText(/Fait mieux sur : indépendance d'un géant tech/)).toBeVisible();
        // Amazon has no parent group: the row names Amazon itself, not a bare "Non".
        await expect(page.getByText('Types différents')).toHaveCount(0);
    });

    test('a giant that scores better is not crowned over an independent service', async ({ page }) => {
        await page.goto('/comparer?services=discord,wechat');

        await expect(page.getByText('Pas de gagnant désigné')).toBeVisible();
        await expect(page.getByText(/WeChat fait mieux sur plus de critères, mais appartient à un géant/)).toBeVisible();
    });

    test('a tie shows no "leave" call to action', async ({ page }) => {
        await page.goto('/comparer?services=clearview-ai,amazon');

        await expect(page.getByText('Pas de gagnant désigné')).toBeVisible();
        await expect(page.getByText(/les traceurs de Clearview AI n'ont pas été mesurés/)).toBeVisible();
        await expect(page.getByRole('button', { name: /^Quitter /i })).toHaveCount(0);
    });
});
