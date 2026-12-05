import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as setup, expect } from '@playwright/test';
import { getE2ECredentials } from '../utils/supabaseClient';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = path.resolve(__dirname, '../../playwright/.auth/user.json');

setup('authenticate E2E user and persist storageState', async ({ page }) => {
  const { email, password } = getE2ECredentials();

  await page.goto('/');

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();

  await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rekam suara' })).toBeVisible();

  const hasSession = await page.evaluate(() => Boolean(window.localStorage.getItem('catat-uang-auth')));
  expect(hasSession).toBe(true);

  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  await page.context().storageState({ path: AUTH_FILE });
});
