import { test as base } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';
import { HistoryPage } from '../pages/HistoryPage';
import { QuickTextModalPage } from '../pages/QuickTextModalPage';
import { TransactionModalPage } from '../pages/TransactionModalPage';
import { E2EDataManager } from '../utils/supabaseClient';

export interface AppFixtures {
  dashboardPage: DashboardPage;
  transactionModal: TransactionModalPage;
  quickTextModal: QuickTextModalPage;
  historyPage: HistoryPage;
  e2eData: E2EDataManager;
}

export const test = base.extend<AppFixtures>({
  dashboardPage: async ({ page }, use) => {
    const dashboardPage = new DashboardPage(page);
    await use(dashboardPage);
  },

  transactionModal: async ({ page }, use) => {
    const transactionModal = new TransactionModalPage(page);
    await use(transactionModal);
  },

  quickTextModal: async ({ page }, use) => {
    const quickTextModal = new QuickTextModalPage(page);
    await use(quickTextModal);
  },

  historyPage: async ({ page }, use) => {
    const historyPage = new HistoryPage(page);
    await use(historyPage);
  },

  e2eData: async ({}, use) => {
    const manager = new E2EDataManager();
    try {
      await use(manager);
    } finally {
      await manager.cleanup();
    }
  },
});

export { expect } from '@playwright/test';
