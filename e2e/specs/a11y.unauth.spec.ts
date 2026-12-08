import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../fixtures/base.fixture';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Unauthenticated accessibility audit (WCAG 2.1 AA)', () => {
  test('Login, Register, and Forgot Password views have zero WCAG 2.1 AA violations @a11y', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Catat Uang' })).toBeVisible();

    const loginResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(loginResults.violations, 'Login view WCAG violations').toEqual([]);

    // Switch to Register mode and audit
    await page.getByRole('button', { name: 'Belum punya akun? Daftar dulu' }).click();
    await expect(page.getByLabel('Ulangi kata sandi')).toBeVisible();

    const registerResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(registerResults.violations, 'Register view WCAG violations').toEqual([]);

    // Switch back to Login, then to Forgot Password mode and audit
    await page.getByRole('button', { name: 'Sudah punya akun? Masuk' }).click();
    await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
    await expect(page.getByRole('button', { name: 'Kirim tautan atur ulang' })).toBeVisible();

    const forgotResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(forgotResults.violations, 'Forgot password view WCAG violations').toEqual([]);
  });
});
