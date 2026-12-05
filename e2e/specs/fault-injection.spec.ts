import { test, expect } from '../fixtures/base.fixture';
import { getAppTodayDate } from '../utils/supabaseClient';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN9cAAAAASUVORK5CYII=',
  'base64'
);

test.describe('API fault injection and error recovery', () => {
  test('displays server error and preserves form state when POST /api/transactions returns 500 @fault', async ({
    dashboardPage,
    transactionModal,
    page,
  }) => {
    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Simulasi gangguan server' }),
        });
        return;
      }
      await route.continue();
    });

    await dashboardPage.goto();
    await dashboardPage.openQuickExpense();
    await transactionModal.expectOpen('Catatan baru');

    await transactionModal.fillTransaction({
      amount: 50_000,
      description: 'Test server error',
    });
    await transactionModal.save();

    await expect(transactionModal.dialog).toBeVisible();
    await expect(transactionModal.errorAlert).toHaveText('Simulasi gangguan server');
    await expect(transactionModal.descriptionInput).toHaveValue('Test server error');
  });

  test('displays duplicate warning when POST /api/transactions returns 409 POSSIBLE_DUPLICATE @fault', async ({
    dashboardPage,
    transactionModal,
    page,
  }) => {
    const duplicateMessage = 'Transaksi serupa baru saja dicatat kurang dari 60 detik lalu.';

    await page.route('**/api/transactions', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'POSSIBLE_DUPLICATE',
            message: duplicateMessage,
            isWarning: true,
          }),
        });
        return;
      }
      await route.continue();
    });

    await dashboardPage.goto();
    await dashboardPage.openQuickExpense();
    await transactionModal.expectOpen('Catatan baru');

    await transactionModal.fillTransaction({
      amount: 25_000,
      description: 'Kopi duplikat',
    });
    await transactionModal.save();

    await expect(transactionModal.dialog).toBeVisible();
    await expect(transactionModal.errorAlert).toHaveText(duplicateMessage);
  });

  test('handles screenshot AI parse failure (500) and mocked draft success deterministically @fault', async ({
    dashboardPage,
    transactionModal,
    page,
  }) => {
    await page.route('**/api/image/parse', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Layanan AI sedang sibuk.' }),
      });
    });

    await dashboardPage.goto();
    await dashboardPage.uploadScreenshotViaPicker(TINY_PNG, 'failed-receipt.png');

    await expect(dashboardPage.imageErrorAlert).toHaveText('Layanan AI sedang sibuk.');
    await transactionModal.expectClosed();

    // Switch route mock to deterministic 200 parsed draft without saving to DB
    await page.unroute('**/api/image/parse');
    await page.route('**/api/image/parse', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          type: 'EXPENSE',
          amount_idr: 85_000,
          category: 'Belanja',
          occurred_on: getAppTodayDate(),
          description: 'Transfer QRIS Toko Buku',
        }),
      });
    });

    await dashboardPage.uploadScreenshotViaPicker(TINY_PNG, 'qris-receipt.png');

    await transactionModal.expectOpen('Draf dari tangkapan layar');
    await expect(transactionModal.amountInput).toHaveValue('85.000');
    await expect(transactionModal.descriptionInput).toHaveValue('Transfer QRIS Toko Buku');

    await transactionModal.cancelButton.click();
    await transactionModal.expectClosed();
  });

  test('displays error alert when Quick Text parser returns 500 and preserves input @fault', async ({
    dashboardPage,
    quickTextModal,
    page,
  }) => {
    await page.route('**/api/text/parse', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Parser teks sedang tidak tersedia' }),
      });
    });

    await dashboardPage.goto();
    await dashboardPage.openQuickText();
    await quickTextModal.expectOpen();
    await quickTextModal.submitText('Makan siang 25rb', 'EXPENSE');

    await expect(quickTextModal.errorAlert).toHaveText('Parser teks sedang tidak tersedia');
    await expect(quickTextModal.textarea).toHaveValue('Makan siang 25rb');
  });

  test('automatically retries and recovers from a transient 503 on /api/summary @fault', async ({
    dashboardPage,
    page,
  }) => {
    let attempts = 0;

    await page.route('**/api/summary*', async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Service temporarily unavailable' }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          period: '2026-12',
          total_expense: 123_000,
          total_income: 500_000,
          net_balance: 377_000,
          top_expense_categories: [],
        }),
      });
    });

    await dashboardPage.goto();

    await expect(dashboardPage.expenseGroup).toContainText('123.000', { timeout: 10_000 });
    await dashboardPage.expectSummaryAmounts({
      expense: '123.000',
      income: 'Rp 500.000',
      balance: 'Rp 377.000',
    });
    expect(attempts).toBeGreaterThanOrEqual(2);
  });
});
