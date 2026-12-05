import { test, expect } from '../fixtures/base.fixture';

test.describe('PWA offline resilience and expired session handling', () => {
  test('shows and hides OfflineBanner when network connectivity drops and recovers @resilience', async ({
    dashboardPage,
    context,
    page,
  }) => {
    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    const offlineBanner = page
      .getByRole('status')
      .filter({ hasText: 'Sedang offline. Catatan baru belum bisa disimpan.' });
    await expect(offlineBanner).toBeHidden();

    // Simulate going offline
    await context.setOffline(true);
    await expect(offlineBanner).toBeVisible();

    // Recover connectivity and verify banner dismisses automatically
    await context.setOffline(false);
    await expect(offlineBanner).toBeHidden();
  });

  test('automatically signs out to Login view on HTTP 401 without revoking shared session @resilience', async ({
    dashboardPage,
    page,
  }) => {
    // Intercept Supabase remote logout so signing out locally never revokes the shared storageState token
    await page.route('**/auth/v1/logout*', async (route) => {
      await route.fulfill({ status: 204, body: '' });
    });

    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    // Force an authenticated API endpoint to return 401 Unauthorized
    await page.route('**/api/transactions*', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Token expired' }),
      });
    });

    await dashboardPage.openHistory();

    // Unauthorized handler must sign out locally and return the user to LoginView
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeVisible();
    await expect(dashboardPage.logoutButton).toBeHidden();

    const storedSession = await page.evaluate(() =>
      window.localStorage.getItem('catat-uang-auth')
    );
    expect(storedSession).toBeNull();
  });
});
