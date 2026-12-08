import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../fixtures/base.fixture';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Authenticated accessibility audit (WCAG 2.1 AA)', () => {
  test('Dashboard, modals, and History views have zero WCAG 2.1 AA violations @a11y', async ({
    dashboardPage,
    transactionModal,
    quickTextModal,
    page,
  }) => {
    // Settle CSS fade/slide-up animations instantly so axe-core measures final contrast, not mid-opacity frames
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    // Audit Home / Dashboard view
    const homeResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(homeResults.violations, 'Dashboard view WCAG violations').toEqual([]);

    // Audit Manual Transaction Draft Modal
    await dashboardPage.openQuickExpense();
    await transactionModal.expectOpen('Catatan baru');

    const draftModalResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(draftModalResults.violations, 'Transaction draft modal WCAG violations').toEqual([]);

    await transactionModal.cancelButton.click();
    await transactionModal.expectClosed();

    // Audit Quick Text Input Modal
    await dashboardPage.openQuickText();
    await quickTextModal.expectOpen();

    const quickTextResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(quickTextResults.violations, 'Quick text modal WCAG violations').toEqual([]);

    await quickTextModal.dialog.getByRole('button', { name: 'Tutup' }).click();
    await expect(quickTextModal.dialog).toBeHidden();

    // Audit History view once transactions finish loading
    await dashboardPage.openHistory();
    await expect(page.getByRole('button', { name: 'Semua', exact: true })).toBeVisible();
    await expect(page.getByText('Memuat catatan…')).toBeHidden();

    const historyResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(historyResults.violations, 'History view WCAG violations').toEqual([]);
  });
});
