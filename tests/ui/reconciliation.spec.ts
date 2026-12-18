import { test, expect } from '../fixtures';

test.describe('Bank reconciliation', () => {
  test.beforeEach(async ({ signedIn }) => {});

  test('TC-REC-01: seed data shows one unmatched bank line (bank charges) @smoke', async ({ recPage }) => {
    await recPage.goto();
    await expect(recPage.bookBalance).toHaveText('45,700.00');
    await expect(recPage.bankBalance).toHaveText('45,450.00');
    await expect(recPage.difference).toHaveText('-250.00');
    await expect(recPage.status).toHaveText('Not reconciled');
    await expect(recPage.matched).toHaveText('5');
    await expect(recPage.unmatchedBank).toHaveCount(1);
    await expect(recPage.unmatchedBank).toContainText('BANK CHARGES');
  });

  test('TC-REC-02: recording the bank charge in the books reconciles the account (end-to-end)', async ({ page, txnPage, recPage }) => {
    await txnPage.goto();
    await txnPage.addEntry({ date: '2026-11-12', description: 'Bank charges - November', amount: '250', type: 'Cr' });
    await expect(txnPage.success).toHaveText(/added/);

    await page.getByTestId('nav-reconciliation').click();
    await expect(recPage.difference).toHaveText('0.00');
    await expect(recPage.status).toHaveText('Reconciled');
    await expect(recPage.matched).toHaveText('6');
    await expect(recPage.unmatchedBank).toHaveCount(0);
  });

  test('TC-REC-03: a book entry with no bank line is listed as unmatched', async ({ page, txnPage, recPage }) => {
    await txnPage.goto();
    await txnPage.addEntry({ date: '2026-11-14', description: 'Cheque not yet cleared', amount: '1800', type: 'Cr' });
    await recPage.goto();
    await expect(recPage.unmatchedBook).toHaveCount(1);
    await expect(recPage.unmatchedBook).toContainText('Cheque not yet cleared');
    await expect(recPage.status).toHaveText('Not reconciled');
  });

  test('TC-REC-04: same amount but wrong type (Dr vs Cr) does not match', async ({ txnPage, recPage }) => {
    await txnPage.goto();
    await txnPage.addEntry({ date: '2026-11-12', description: 'Charges posted as Dr by mistake', amount: '250', type: 'Dr' });
    await recPage.goto();
    await expect(recPage.unmatchedBank).toHaveCount(1);
    await expect(recPage.unmatchedBook).toHaveCount(1);
  });
});
