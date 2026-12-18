import { test, expect, USER } from '../fixtures';

test.describe('Login @smoke', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('TC-LOGIN-01: valid credentials open the Transactions page', async ({ page, loginPage }) => {
    await loginPage.login(USER.username, USER.password);
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByRole('heading', { name: 'Bank book entries' })).toBeVisible();
  });

  test('TC-LOGIN-02: wrong password shows an error and stays on login', async ({ page, loginPage }) => {
    await loginPage.login(USER.username, 'wrong-password');
    await expect(loginPage.error).toHaveText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('TC-LOGIN-03: empty fields are rejected', async ({ loginPage }) => {
    await loginPage.login('', '');
    await expect(loginPage.error).toHaveText('Username and password are required');
  });

  test('TC-LOGIN-04: username is case-sensitive', async ({ loginPage }) => {
    await loginPage.login(USER.username.toUpperCase(), USER.password);
    await expect(loginPage.error).toHaveText('Invalid username or password');
  });

  test('TC-LOGIN-05: protected pages redirect to login when signed out', async ({ page }) => {
    await page.goto('/reconciliation');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('TC-LOGIN-06: logout ends the session', async ({ page, loginPage }) => {
    await loginPage.login(USER.username, USER.password);
    await page.getByTestId('nav-logout').click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/transactions');
    await expect(page).toHaveURL(/\/login$/);
  });
});
