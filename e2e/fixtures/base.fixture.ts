import { test as base } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';
import { E2EDataManager } from '../utils/supabaseClient';

export interface AppFixtures {
  dashboardPage: DashboardPage;
  e2eData: E2EDataManager;
}

export const test = base.extend<AppFixtures>({
  dashboardPage: async ({ page }, use) => {
    const dashboardPage = new DashboardPage(page);
    await use(dashboardPage);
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
