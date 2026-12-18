import { Page, Locator, expect } from '@playwright/test';

export class ReconciliationPage {
  readonly bookBalance: Locator;
  readonly bankBalance: Locator;
  readonly difference: Locator;
  readonly status: Locator;
  readonly matched: Locator;
  readonly unmatchedBank: Locator;
  readonly unmatchedBook: Locator;

  constructor(private readonly page: Page) {
    this.bookBalance = page.getByTestId('rec-book-balance');
    this.bankBalance = page.getByTestId('rec-bank-balance');
    this.difference = page.getByTestId('rec-difference');
    this.status = page.getByTestId('rec-status');
    this.matched = page.getByTestId('rec-matched');
    this.unmatchedBank = page.getByTestId('unmatched-bank');
    this.unmatchedBook = page.getByTestId('unmatched-book');
  }

  async goto() {
    await this.page.goto('/reconciliation');
    await expect(this.page.getByRole('heading', { name: /Reconciliation/ })).toBeVisible();
  }
}
