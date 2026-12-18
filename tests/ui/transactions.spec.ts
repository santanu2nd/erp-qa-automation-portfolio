import { test, expect } from '../fixtures';

const DATE = '2026-11-15';

test.describe('Bank book entries', () => {
  test.beforeEach(async ({ signedIn, txnPage }) => {
    await txnPage.goto();
  });

  test('TC-TXN-01: seed data and book balance are shown @smoke', async ({ txnPage }) => {
    await expect(txnPage.rows).toHaveCount(5);
    // 50,000 + 12,500 - 8,200 - 15,000 + 6,400 = 45,700
    await expect(txnPage.bookBalance).toHaveText('45,700.00');
  });

  test('TC-TXN-02: adding a Dr entry adds a row and increases the balance', async ({ txnPage }) => {
    await txnPage.addEntry({ date: DATE, description: 'Customer receipt - INV-1003', amount: '3000', type: 'Dr' });
    await expect(txnPage.success).toHaveText(/Entry \d+ added/);
    await expect(txnPage.rowFor('Customer receipt - INV-1003')).toHaveCount(1);
    await expect(txnPage.bookBalance).toHaveText('48,700.00');
  });

  test('TC-TXN-03: adding a Cr entry decreases the balance', async ({ txnPage }) => {
    await txnPage.addEntry({ date: DATE, description: 'Bank charges', amount: '250', type: 'Cr' });
    await expect(txnPage.bookBalance).toHaveText('45,450.00');
  });

  test('TC-TXN-04: deleting an entry removes the row and updates the balance', async ({ page, txnPage }) => {
    await page.getByTestId('delete-4').click(); // Office rent, Cr 15,000
    await expect(txnPage.rows).toHaveCount(4);
    await expect(txnPage.bookBalance).toHaveText('60,700.00');
  });

  test.describe('Validation (negative)', () => {
    const cases = [
      { name: 'TC-TXN-05: missing description', input: { description: '', amount: '100' }, error: 'Description is required' },
      { name: 'TC-TXN-06: zero amount', input: { description: 'Zero', amount: '0' }, error: 'Amount must be greater than 0' },
      { name: 'TC-TXN-07: negative amount', input: { description: 'Negative', amount: '-50' }, error: 'Amount must be greater than 0' },
      { name: 'TC-TXN-08: text in amount', input: { description: 'Text', amount: 'abc' }, error: 'Amount must be a number' },
      { name: 'TC-TXN-09: three decimal places', input: { description: 'Decimals', amount: '10.555' }, error: 'Amount can have at most 2 decimal places' },
    ];
    for (const c of cases) {
      test(c.name, async ({ txnPage }) => {
        await txnPage.addEntry({ date: DATE, type: 'Dr', ...c.input } as any);
        await expect(txnPage.errors).toContainText(c.error);
        await expect(txnPage.rows).toHaveCount(5); // nothing was saved
      });
    }

    test('TC-TXN-10: future date is rejected', async ({ txnPage }) => {
      await txnPage.addEntry({ date: '2099-01-01', description: 'Future', amount: '10', type: 'Dr' });
      await expect(txnPage.errors).toContainText('Date cannot be in the future');
    });

    test('TC-TXN-11: description over 100 characters is rejected', async ({ txnPage }) => {
      await txnPage.addEntry({ date: DATE, description: 'x'.repeat(101), amount: '10', type: 'Dr' });
      await expect(txnPage.errors).toContainText('100 characters or fewer');
    });
  });

  test.describe('Boundary values', () => {
    test('TC-TXN-12: minimum amount 0.01 is accepted', async ({ txnPage }) => {
      await txnPage.addEntry({ date: DATE, description: 'Min amount', amount: '0.01', type: 'Dr' });
      await expect(txnPage.rowFor('Min amount')).toContainText('0.01');
    });

    test('TC-TXN-13: maximum amount 9,999,999.99 is accepted', async ({ txnPage }) => {
      await txnPage.addEntry({ date: DATE, description: 'Max amount', amount: '9999999.99', type: 'Dr' });
      await expect(txnPage.rowFor('Max amount')).toContainText('99,99,999.99');
    });

    test('TC-TXN-14: 10,000,000.00 (max + 0.01) is rejected', async ({ txnPage }) => {
      await txnPage.addEntry({ date: DATE, description: 'Over max', amount: '10000000', type: 'Dr' });
      await expect(txnPage.errors).toContainText('cannot exceed 9,999,999.99');
    });

    test('TC-TXN-15: description of exactly 100 characters is accepted', async ({ txnPage }) => {
      const desc = 'D'.repeat(100);
      await txnPage.addEntry({ date: DATE, description: desc, amount: '1', type: 'Dr' });
      await expect(txnPage.rowFor(desc)).toHaveCount(1);
    });
  });

  test('TC-TXN-16: HTML in description is shown as text, not executed (XSS check)', async ({ page, txnPage }) => {
    const payload = '<img src=x onerror="window.__xss=1">';
    await txnPage.addEntry({ date: DATE, description: payload, amount: '1', type: 'Dr' });
    await expect(txnPage.rowFor(payload)).toHaveCount(1);
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  });

  // Known defect: see docs/bug-reports/BUG-001.md.
  // test.fail() marks this as an expected failure: the run stays green while the bug is open,
  // and Playwright flags it as soon as the bug is fixed so the marker can be removed.
  test('TC-TXN-17: amount with thousands separator "1,250.00" is saved as 1250 [BUG-001]', async ({ txnPage }) => {
    test.fail(true, 'BUG-001: comma in amount is parsed as 1');
    await txnPage.addEntry({ date: DATE, description: 'Comma amount', amount: '1,250.00', type: 'Dr' });
    await expect(txnPage.rowFor('Comma amount')).toContainText('1,250.00', { timeout: 3000 });
  });
});
