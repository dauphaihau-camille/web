import { expect, test } from '@playwright/test';

import { apiBaseUrl, mockLoginApi } from './helpers/api-mocks';

test.describe('login flow', () => {
  test('shows client validation for an invalid email without calling the API', async ({
    page,
  }) => {
    let startRequestCount = 0;

    await page.route(`${apiBaseUrl}/auth/email/start`, async route => {
      startRequestCount += 1;
      await route.abort();
    });

    await page.goto('/login');
    await expect(page.getByText('or continue with')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Google' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'GitHub' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with a passkey' })).toBeVisible();
    await page.getByLabel('Email').fill('invalid-email');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByText('Invalid email address')).toBeVisible();
    expect(startRequestCount).toBe(0);
  });

  test('redirects to the requested path after a successful login', async ({ page }) => {
    await mockLoginApi(page);

    await page.goto('/login?redirectTo=%2F');
    await page.getByLabel('Email').fill('member@example.com');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByLabel('Email')).toHaveValue('member@example.com');
    await expect(page.getByLabel('Email')).toBeEditable();
    await page.getByPlaceholder('123456').fill('123456');
    await page.getByRole('button', { name: 'Verify code' }).click();

    await expect(page).toHaveURL('http://127.0.0.1:5102/');
    await expect(
      page.getByRole('link', { name: /get start for free/i }),
    ).toBeVisible();
  });

  test('logs in with a password when the API branches to password', async ({ page }) => {
    await mockLoginApi(page, {
      startBody: { method: 'password' },
    });

    await page.goto('/login?redirectTo=%2F');
    await page.getByLabel('Email').fill('member@example.com');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByLabel('Email')).toHaveValue('member@example.com');
    await expect(page.getByLabel('Email')).toBeEditable();
    await page.getByLabel('Password').fill('strong-password');
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL('http://127.0.0.1:5102/');
  });

  test('returns to the email step when editing the email after branching', async ({ page }) => {
    await mockLoginApi(page);

    await page.goto('/login');
    await page.getByLabel('Email').fill('member@example.com');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByLabel('Enter login code')).toBeVisible();

    await page.getByLabel('Email').fill('other@example.com');

    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    await expect(page.getByLabel('Enter login code')).toHaveCount(0);
  });

  test('shows the API error when login fails', async ({ page }) => {
    await mockLoginApi(page, {
      verifyStatus: 401,
      verifyBody: {
        message: 'Invalid login code.',
      },
      currentUserStatus: 401,
      workspaces: [],
    });

    await page.goto('/login');
    await page.getByLabel('Email').fill('member@example.com');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByPlaceholder('123456').fill('123456');
    await page.getByRole('button', { name: 'Verify code' }).click();

    await expect(
      page.getByText(/invalid or expired/i),
    ).toBeVisible();
    await expect(page).toHaveURL('http://127.0.0.1:5102/login');
  });
});
