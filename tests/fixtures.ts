import { test as base, expect, APIRequestContext } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { TransactionsPage } from '../pages/TransactionsPage';
import { ReconciliationPage } from '../pages/ReconciliationPage';

export const USER = { username: 'qa.user', password: 'Test@123' };

/** Resets the demo app to its seed data so every test starts from a known state. */
export async function resetData(request: APIRequestContext) {
  const r = await request.post('/api/reset');
  expect(r.ok()).toBeTruthy();
}

/** Logs in through the API and returns a bearer token. */
export async function apiToken(request: APIRequestContext) {
  const r = await request.post('/api/login', { data: USER });
  expect(r.status()).toBe(200);
  return (await r.json()).token as string;
}

type Fixtures = {
  loginPage: LoginPage;
  txnPage: TransactionsPage;
  recPage: ReconciliationPage;
  /** A page already signed in, with fresh seed data. */
  signedIn: void;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  txnPage: async ({ page }, use) => use(new TransactionsPage(page)),
  recPage: async ({ page }, use) => use(new ReconciliationPage(page)),
  signedIn: async ({ page, request }, use) => {
    await resetData(request);
    const login = new LoginPage(page);
    await login.goto();
    await login.login(USER.username, USER.password);
    await expect(page).toHaveURL(/\/transactions$/);
    await use();
  },
});

export { expect };
