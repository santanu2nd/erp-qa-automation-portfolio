import { Page, Locator, expect } from '@playwright/test';

export type EntryInput = { date: string; description: string; amount: string; type: 'Dr' | 'Cr' };

export class TransactionsPage {
  readonly date: Locator;
  readonly description: Locator;
  readonly amount: Locator;
  readonly type: Locator;
  readonly submit: Locator;
  readonly errors: Locator;
  readonly success: Locator;
  readonly rows: Locator;
  readonly bookBalance: Locator;

  constructor(private readonly page: Page) {
    this.date = page.getByTestId('txn-date');
    this.description = page.getByTestId('txn-description');
    this.amount = page.getByTestId('txn-amount');
    this.type = page.getByTestId('txn-type');
    this.submit = page.getByTestId('txn-submit');
    this.errors = page.getByTestId('form-errors');
    this.success = page.getByTestId('form-success');
    this.rows = page.getByTestId('txn-row');
    this.bookBalance = page.getByTestId('book-balance');
  }

  async goto() {
    await this.page.goto('/transactions');
    await expect(this.page.getByRole('heading', { name: 'Bank book entries' })).toBeVisible();
    await expect(this.rows.first()).toBeVisible();
  }

  async addEntry(e: EntryInput) {
    await this.date.fill(e.date);
    await this.description.fill(e.description);
    await this.amount.fill(e.amount);
    await this.type.selectOption(e.type);
    await this.submit.click();
  }

  rowFor(description: string) {
    return this.rows.filter({ hasText: description });
  }
}
