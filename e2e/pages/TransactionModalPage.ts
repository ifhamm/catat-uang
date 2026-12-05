import { expect, type Locator, type Page } from '@playwright/test';

export type ModalTransactionType = 'EXPENSE' | 'INCOME';

export interface FillTransactionOptions {
  type?: ModalTransactionType;
  amount?: number | string;
  category?: string;
  occurredOn?: string;
  description?: string;
}

export class TransactionModalPage {
  readonly page: Page;
  readonly dialog: Locator;
  readonly expenseTypeButton: Locator;
  readonly incomeTypeButton: Locator;
  readonly amountInput: Locator;
  readonly dateInput: Locator;
  readonly descriptionInput: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly closeButton: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.expenseTypeButton = this.dialog.getByRole('button', {
      name: 'Pengeluaran',
      exact: true,
    });
    this.incomeTypeButton = this.dialog.getByRole('button', {
      name: 'Pemasukan',
      exact: true,
    });
    this.amountInput = this.dialog.getByLabel('Nominal');
    this.dateInput = this.dialog.getByLabel('Tanggal kejadian');
    this.descriptionInput = this.dialog.getByLabel('Keterangan');
    this.saveButton = this.dialog.getByRole('button', { name: 'Simpan transaksi' });
    this.cancelButton = this.dialog.getByRole('button', { name: 'Batal' });
    this.closeButton = this.dialog.getByRole('button', { name: 'Tutup' });
    this.errorAlert = this.dialog.getByRole('alert');
  }

  async expectOpen(title?: string): Promise<void> {
    await expect(this.dialog).toBeVisible();
    if (title) {
      await expect(this.dialog.getByRole('heading', { name: title })).toBeVisible();
    }
  }

  async selectType(type: ModalTransactionType): Promise<void> {
    if (type === 'EXPENSE') {
      await this.expenseTypeButton.click();
    } else {
      await this.incomeTypeButton.click();
    }
  }

  async selectCategory(category: string): Promise<void> {
    await this.dialog.getByRole('button', { name: category, exact: true }).click();
  }

  async fillTransaction(options: FillTransactionOptions): Promise<void> {
    if (options.type) {
      await this.selectType(options.type);
    }
    if (options.amount !== undefined) {
      await this.amountInput.fill(String(options.amount));
    }
    if (options.category) {
      await this.selectCategory(options.category);
    }
    if (options.occurredOn !== undefined) {
      await this.dateInput.fill(options.occurredOn);
    }
    if (options.description !== undefined) {
      await this.descriptionInput.fill(options.description);
    }
  }

  async save(): Promise<void> {
    await this.saveButton.click();
  }

  async expectClosed(): Promise<void> {
    await expect(this.dialog).toBeHidden();
  }
}
