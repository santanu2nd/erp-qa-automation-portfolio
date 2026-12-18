import { test, expect } from '@playwright/test';
import { resetData, apiToken } from '../fixtures';

let auth: Record<string, string>;

test.beforeEach(async ({ request }) => {
  await resetData(request);
  auth = { Authorization: `Bearer ${await apiToken(request)}` };
});

test.describe('Auth', () => {
  test('TC-API-01: request without a token returns 401', async ({ request }) => {
    const r = await request.get('/api/transactions');
    expect(r.status()).toBe(401);
    expect(await r.json()).toEqual({ error: 'Authentication required' });
  });

  test('TC-API-02: wrong credentials return 401', async ({ request }) => {
    const r = await request.post('/api/login', { data: { username: 'qa.user', password: 'nope' } });
    expect(r.status()).toBe(401);
  });

  test('TC-API-03: invalid token returns 401', async ({ request }) => {
    const r = await request.get('/api/transactions', { headers: { Authorization: 'Bearer not-a-real-token' } });
    expect(r.status()).toBe(401);
  });
});

test.describe('GET /api/transactions', () => {
  test('TC-API-04: returns the seed list with the expected schema @smoke', async ({ request }) => {
    const r = await request.get('/api/transactions', { headers: auth });
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain('application/json');
    const list = await r.json();
    expect(list).toHaveLength(5);
    for (const t of list) {
      expect(t).toEqual({
        id: expect.any(Number),
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        description: expect.any(String),
        amount: expect.any(Number),
        type: expect.stringMatching(/^(Dr|Cr)$/),
      });
    }
  });

  test('TC-API-05: GET by id returns one entry; unknown id returns 404', async ({ request }) => {
    const ok = await request.get('/api/transactions/2', { headers: auth });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).description).toBe('Customer receipt - INV-1001');

    const missing = await request.get('/api/transactions/999', { headers: auth });
    expect(missing.status()).toBe(404);
    expect((await missing.json()).error).toBe('Transaction 999 not found');
  });
});

test.describe('POST /api/transactions', () => {
  const valid = { date: '2026-11-15', description: 'API created entry', amount: 1500.5, type: 'Dr' };

  test('TC-API-06: valid entry returns 201 and is persisted', async ({ request }) => {
    const r = await request.post('/api/transactions', { headers: auth, data: valid });
    expect(r.status()).toBe(201);
    const created = await r.json();
    expect(created).toMatchObject(valid);
    expect(created.id).toBeGreaterThan(5);

    const fetched = await request.get(`/api/transactions/${created.id}`, { headers: auth });
    expect(await fetched.json()).toEqual(created);
  });

  test('TC-API-07: amount sent as a numeric string is accepted', async ({ request }) => {
    const r = await request.post('/api/transactions', { headers: auth, data: { ...valid, amount: '99.99' } });
    expect(r.status()).toBe(201);
    expect((await r.json()).amount).toBe(99.99);
  });

  const invalid: Array<[string, Record<string, unknown>, string]> = [
    ['TC-API-08: missing description', { description: '' }, 'Description is required'],
    ['TC-API-09: invalid type', { type: 'XX' }, 'Type must be Dr or Cr'],
    ['TC-API-10: bad date format', { date: '15-11-2026' }, 'Date must be a valid date (YYYY-MM-DD)'],
    ['TC-API-11: zero amount', { amount: 0 }, 'Amount must be greater than 0'],
    ['TC-API-12: missing amount', { amount: null }, 'Amount must be a number'],
  ];
  for (const [name, patch, message] of invalid) {
    test(`${name} returns 400 with a clear message`, async ({ request }) => {
      const r = await request.post('/api/transactions', { headers: auth, data: { ...valid, ...patch } });
      expect(r.status()).toBe(400);
      expect((await r.json()).errors).toContain(message);
    });
  }

  test('TC-API-13: several invalid fields return all errors at once', async ({ request }) => {
    const r = await request.post('/api/transactions', { headers: auth, data: { date: 'x', description: '', amount: -1, type: 'Z' } });
    expect(r.status()).toBe(400);
    expect((await r.json()).errors).toHaveLength(4);
  });

  test('TC-API-14: malformed JSON returns 400', async ({ request }) => {
    const r = await request.post('/api/transactions', {
      headers: { ...auth, 'Content-Type': 'application/json' },
      data: '{"description": "broken"',
    });
    expect(r.status()).toBe(400);
  });

  test('TC-API-15: comma amount "1,250.00" should be stored as 1250 [BUG-001]', async ({ request }) => {
    test.fail(true, 'BUG-001: comma in amount is parsed as 1');
    const r = await request.post('/api/transactions', { headers: auth, data: { ...valid, amount: '1,250.00' } });
    expect((await r.json()).amount).toBe(1250);
  });
});

test.describe('DELETE /api/transactions/:id', () => {
  test('TC-API-16: delete returns 204; a second delete returns 404', async ({ request }) => {
    const first = await request.delete('/api/transactions/3', { headers: auth });
    expect(first.status()).toBe(204);
    const second = await request.delete('/api/transactions/3', { headers: auth });
    expect(second.status()).toBe(404);
  });
});

test.describe('GET /api/reconciliation', () => {
  test('TC-API-17: reconciliation totals agree with the raw data', async ({ request }) => {
    const [book, bank, rec] = await Promise.all([
      request.get('/api/transactions', { headers: auth }).then((r) => r.json()),
      request.get('/api/bank-statement', { headers: auth }).then((r) => r.json()),
      request.get('/api/reconciliation', { headers: auth }).then((r) => r.json()),
    ]);
    const net = (rows: any[]) => Math.round(rows.reduce((s, t) => s + (t.type === 'Dr' ? t.amount : -t.amount), 0) * 100) / 100;
    expect(rec.bookBalance).toBe(net(book));
    expect(rec.bankBalance).toBe(net(bank));
    expect(rec.difference).toBe(Math.round((rec.bankBalance - rec.bookBalance) * 100) / 100);
    expect(rec.matchedCount + rec.unmatchedBank.length).toBe(bank.length);
  });
});
