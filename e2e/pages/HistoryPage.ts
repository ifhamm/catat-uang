import { expect, type Locator, type Page } from '@playwright/test';

export type HistoryFilterType = 'ALL' | 'EXPENSE' | 'INCOME';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class HistoryPage {
  readonly page: Page;
  readonly allFilter: Locator;
  readonly expenseFilter: Locator;
  readonly incomeFilter: Locator;
  readonly detailDialog: Locator;
  readonly editButton: Locator;
  readonly deleteButton: Locator;
  readonly closeDetailButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.allFilter = page.getByRole('button', { name: 'Semua', exact: true });
    this.expenseFilter = page.getByRole('button', { name: 'Pengeluaran', exact: true });
    this.incomeFilter = page.getByRole('button', { name: 'Pemasukan', exact: true });
    this.detailDialog = page.getByRole('dialog', { name: 'Detail catatan' });
    this.editButton = this.detailDialog.getByRole('button', { name: 'Ubah' });
    this.deleteButton = this.detailDialog.getByRole('button', { name: 'Hapus' });
    this.closeDetailButton = this.detailDialog.getByRole('button', { name: 'Tutup' });
  }

  async filterBy(type: HistoryFilterType): Promise<void> {
    if (type === 'ALL') {
      await this.allFilter.click();
    } else if (type === 'EXPENSE') {
      await this.expenseFilter.click();
    } else {
      await this.incomeFilter.click();
    }
  }

  transactionRow(description: string): Locator {
    return this.page.getByRole('button', {
      name: new RegExp(escapeRegex(description)),
    });
  }

  async openDetail(description: string): Promise<void> {
    await this.transactionRow(description).click();
    await expect(this.detailDialog).toBeVisible();
  }

  async editSelected(): Promise<void> {
    await this.editButton.click();
  }

  async deleteSelected(): Promise<void> {
    await this.deleteButton.click();
    await expect(this.detailDialog).toBeHidden();
  }

  async expectTransactionVisible(
    description: string,
    expectedAmountText?: string
  ): Promise<void> {
    const row = this.transactionRow(description);
    await expect(row).toBeVisible();
    if (expectedAmountText) {
      await expect(row).toContainText(expectedAmountText);
    }
  }

  async expectTransactionHidden(description: string): Promise<void> {
    await expect(this.transactionRow(description)).toBeHidden();
  }
}
