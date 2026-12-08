import { test, expect } from '../fixtures/base.fixture';

test.describe('Authenticated dashboard', () => {
  test('loads dashboard shell and summary with persisted storageState @smoke', async ({
    dashboardPage,
    page,
  }) => {
    await dashboardPage.goto();

    await dashboardPage.expectLoaded(process.env.E2E_USER_EMAIL?.trim());
    await expect(dashboardPage.incomeCardLabel).toBeVisible();
    await expect(dashboardPage.balanceCardLabel).toBeVisible();
    await expect(dashboardPage.quickIncomeButton).toBeVisible();
    await expect(dashboardPage.quickExpenseButton).toBeVisible();
    await expect(dashboardPage.quickTextButton).toBeVisible();
    await expect(dashboardPage.screenshotButton).toBeVisible();

    // Login submit control must not be rendered once authenticated
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeHidden();
  });
});
