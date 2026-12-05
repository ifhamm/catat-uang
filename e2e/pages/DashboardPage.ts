import { expect, type Locator, type Page } from '@playwright/test';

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
}
