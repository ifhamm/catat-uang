import { test, expect } from '../fixtures/base.fixture';
import { getPastMonthInfo } from '../utils/supabaseClient';

test.describe('Monthly balance calculation and category aggregation', () => {
  test('calculates monthly totals, top categories, and transitions from positive to negative net balance @balance', async (
    { dashboardPage, transactionModal, e2eData, page },
    testInfo
  ) => {
    // Isolate desktop and mobile projects into distinct past months so parallel runs never collide
    const monthsAgo = testInfo.project.name === 'mobile-chrome' ? 3 : 2;
    const targetMonth = getPastMonthInfo(monthsAgo);
    const currentMonth = getPastMonthInfo(0).month;

    await e2eData.seedTransaction({
      type: 'INCOME',
      amount_idr: 500_000,
      category: 'Gaji',
      occurred_on: targetMonth.sampleDate,
      description: 'Gaji bulanan',
    });
    await e2eData.seedTransaction({
      type: 'EXPENSE',
      amount_idr: 125_000,
      category: 'Makan dan minum',
      occurred_on: targetMonth.sampleDate,
      description: 'Katering kantor',
    });
    await e2eData.seedTransaction({
      type: 'EXPENSE',
      amount_idr: 75_000,
      category: 'Transportasi',
      occurred_on: targetMonth.sampleDate,
      description: 'Tiket commuter',
    });

    // Wait for the initial current-month summary fetch to settle before stepping backward
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/summary') &&
          res.url().includes(`month=${currentMonth}`) &&
          res.status() === 200
      ),
      dashboardPage.goto(),
    ]);
    await dashboardPage.expectLoaded();
    await dashboardPage.navigateMonthsBack(monthsAgo, targetMonth.displayTitle);

    // Positive balance phase: Income 500k - Expense 200k = +300k
    await dashboardPage.expectSummaryAmounts({
      expense: '200.000',
      income: 'Rp 500.000',
      balance: 'Rp 300.000',
    });

    await expect(dashboardPage.summaryRegion).toContainText('Makan dan minum');
    await expect(dashboardPage.summaryRegion).toContainText('Rp125.000');
    await expect(dashboardPage.summaryRegion).toContainText('Transportasi');
    await expect(dashboardPage.summaryRegion).toContainText('Rp75.000');

    // Add a 400k expense in the same past month to push net balance negative (-Rp 100.000)
    await dashboardPage.openQuickExpense();
    await transactionModal.expectOpen('Catatan baru');
    await transactionModal.fillTransaction({
      amount: 400_000,
      category: 'Tagihan',
      occurredOn: `${targetMonth.month}-16`,
      description: e2eData.tagDescription('Bayar listrik'),
    });
    await transactionModal.save();
    await transactionModal.expectClosed();

    await dashboardPage.expectSummaryAmounts({
      expense: '600.000',
      income: 'Rp 500.000',
      balance: '-Rp 100.000',
    });
  });
});
