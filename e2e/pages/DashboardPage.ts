import { expect, type Locator, type Page } from '@playwright/test';
import { getPastMonthInfo } from '../utils/supabaseClient';

export class DashboardPage {
  readonly page: Page;
  readonly appTitle: Locator;
  readonly logoutButton: Locator;
  readonly prevMonthButton: Locator;
  readonly nextMonthButton: Locator;
  readonly summaryLabel: Locator;
  readonly incomeCardLabel: Locator;
  readonly balanceCardLabel: Locator;
  readonly quickIncomeButton: Locator;
  readonly quickExpenseButton: Locator;
  readonly recordVoiceButton: Locator;
  readonly quickTextButton: Locator;
  readonly screenshotButton: Locator;
  readonly recentHeading: Locator;
  readonly homeNavButton: Locator;
  readonly historyNavButton: Locator;
  readonly summaryRegion: Locator;
  readonly expenseGroup: Locator;
  readonly incomeGroup: Locator;
  readonly balanceGroup: Locator;
  readonly undoToast: Locator;
  readonly undoButton: Locator;
  readonly imageErrorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.appTitle = page.getByRole('heading', { name: 'Catat Uang' });
    this.logoutButton = page.getByRole('button', { name: 'Keluar' });
    this.prevMonthButton = page.getByRole('button', { name: 'Bulan sebelumnya' });
    this.nextMonthButton = page.getByRole('button', { name: 'Bulan berikutnya' });
    this.summaryLabel = page.getByText('Pengeluaran bulan ini');
    this.incomeCardLabel = page.getByText('Pemasukan', { exact: true });
    this.balanceCardLabel = page.getByText('Selisih', { exact: true });
    this.quickIncomeButton = page.getByRole('button', { name: 'Catat pemasukan' });
    this.quickExpenseButton = page.getByRole('button', { name: 'Catat pengeluaran' });
    this.recordVoiceButton = page.getByRole('button', { name: 'Rekam suara' });
    this.quickTextButton = page.getByRole('button', { name: 'Ketik saja' });
    this.screenshotButton = page.getByRole('button', { name: 'Tangkapan layar' });
    this.recentHeading = page.getByRole('heading', { name: 'Catatan terbaru' });
    this.homeNavButton = page.getByRole('button', { name: 'Beranda' });
    this.historyNavButton = page.getByRole('button', { name: 'Riwayat' });
    this.summaryRegion = page.getByRole('region', { name: 'Ringkasan bulan ini' });
    this.expenseGroup = this.summaryRegion.getByRole('group', { name: 'Pengeluaran bulan ini' });
    this.incomeGroup = this.summaryRegion.getByRole('group', { name: 'Pemasukan' });
    this.balanceGroup = this.summaryRegion.getByRole('group', { name: 'Selisih' });
    this.undoToast = page.getByRole('status').filter({ hasText: 'Tersimpan' });
    this.undoButton = this.undoToast.getByRole('button', { name: /Urungkan/i });
    this.imageErrorAlert = page.getByRole('alert');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async expectLoaded(userEmail?: string): Promise<void> {
    await expect(this.appTitle).toBeVisible();
    await expect(this.logoutButton).toBeVisible();
    await expect(this.summaryLabel).toBeVisible();
    await expect(this.recordVoiceButton).toBeVisible();
    await expect(this.recentHeading).toBeVisible();
    await expect(this.homeNavButton).toBeVisible();
    await expect(this.historyNavButton).toBeVisible();

    if (userEmail) {
      await expect(this.page.getByText(userEmail)).toBeVisible();
    }
  }

  async openHistory(): Promise<void> {
    await this.historyNavButton.click();
  }

  async openHome(): Promise<void> {
    await this.homeNavButton.click();
  }

  async openQuickIncome(): Promise<void> {
    await this.quickIncomeButton.click();
  }

  async openQuickExpense(): Promise<void> {
    await this.quickExpenseButton.click();
  }

  async openQuickText(): Promise<void> {
    await this.quickTextButton.click();
  }

  async navigateMonthsBack(steps: number, expectedMonthTitle: string): Promise<void> {
    for (let step = 1; step <= steps; step++) {
      const expectedMonth = getPastMonthInfo(step).month;
      await Promise.all([
        this.page.waitForResponse(
          (res) =>
            res.url().includes('/api/summary') &&
            res.url().includes(`month=${expectedMonth}`) &&
            res.status() === 200
        ),
        this.prevMonthButton.click(),
      ]);
    }
    await expect(this.page.getByText(expectedMonthTitle, { exact: false })).toBeVisible();
  }

  async expectSummaryAmounts({
    expense,
    income,
    balance,
  }: {
    expense: string;
    income: string;
    balance: string;
  }): Promise<void> {
    await expect(this.expenseGroup).toContainText(expense);
    await expect(this.incomeGroup).toContainText(income);
    await expect(this.balanceGroup).toContainText(balance);
    if (!balance.startsWith('-')) {
      await expect(this.balanceGroup).not.toContainText('-Rp');
    }
  }

  async uploadScreenshotViaPicker(buffer: Buffer, fileName = 'receipt.png'): Promise<void> {
    const [fileChooser] = await Promise.all([
      this.page.waitForEvent('filechooser'),
      this.screenshotButton.click(),
    ]);
    await fileChooser.setFiles({
      name: fileName,
      mimeType: 'image/png',
      buffer,
    });
  }
}
