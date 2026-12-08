import { expect, type Locator, type Page } from '@playwright/test';

export type QuickTextType = 'EXPENSE' | 'INCOME';

export class QuickTextModalPage {
  readonly page: Page;
  readonly dialog: Locator;
  readonly expenseTab: Locator;
  readonly incomeTab: Locator;
  readonly textarea: Locator;
  readonly parseButton: Locator;
  readonly manualFormButton: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog', { name: 'Ketik singkat' });
    this.expenseTab = this.dialog.getByRole('button', { name: 'Pengeluaran', exact: true });
    this.incomeTab = this.dialog.getByRole('button', { name: 'Pemasukan', exact: true });
    this.textarea = this.dialog.getByLabel('Catatan transaksi');
    this.parseButton = this.dialog.getByRole('button', { name: 'Periksa catatan' });
    this.manualFormButton = this.dialog.getByRole('button', {
      name: 'Isi manual tanpa bantuan parser',
    });
    this.errorAlert = this.dialog.getByRole('alert');
  }

  async expectOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
  }

  async submitText(text: string, type: QuickTextType = 'EXPENSE'): Promise<void> {
    if (type === 'INCOME') {
      await this.incomeTab.click();
    } else {
      await this.expenseTab.click();
    }
    await this.textarea.fill(text);
    await this.parseButton.click();
  }
}
