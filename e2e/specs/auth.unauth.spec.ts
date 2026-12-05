import { test, expect } from '../fixtures/base.fixture';

test.describe('Unauthenticated access and login validation', () => {
  test('protects app routes and displays an error for invalid credentials @smoke', async ({
    page,
  }) => {
    // Navigating to a sub-route while unauthenticated should fall back to the login screen
    await page.goto('/riwayat');

    await expect(page.getByRole('heading', { name: 'Catat Uang' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Kata sandi')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keluar' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Rekam suara' })).toBeHidden();

    // Submit invalid credentials and verify accessible error alert
    await page.getByLabel('Email').fill('invalid-e2e-user@example.com');
    await page.getByLabel('Kata sandi').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(page.getByRole('alert')).toHaveText('Email atau kata sandi salah.');
  });
});
