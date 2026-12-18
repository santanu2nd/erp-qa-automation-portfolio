import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';

/**
 * Data migration checks: legacy export (CSV) vs migrated target (JSON),
 * compared with plain SQL in an in-memory SQLite database.
 *
 * 1. The clean migration must pass every check.
 * 2. The migration with injected defects must be caught by the right checks.
 *    This proves the checks actually detect problems (a check that never fails proves nothing).
 */

const root = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

function parseCsv(text: string): string[][] {
  return text.trim().split(/\r?\n/).slice(1).map((line) =>
    [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => (m[2] ?? m[1])).slice(0, -1));
}

const checks: Record<string, string> = Object.fromEntries(
  read('sql/migration_checks.sql').split(/^-- name: /m).slice(1).map((block) => {
    const [name, ...rest] = block.split('\n');
    return [name.trim(), rest.join('\n')];
  }),
);

async function buildDb(targetFile: string): Promise<Database> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`CREATE TABLE legacy_ledgers(ledger TEXT, opening_balance REAL);
          CREATE TABLE target_ledgers(ledger TEXT, opening_balance REAL);
          CREATE TABLE legacy_lines(voucher_type TEXT, voucher_no INT, date TEXT, ledger TEXT, debit REAL, credit REAL);
          CREATE TABLE target_lines(voucher_type TEXT, voucher_no INT, date TEXT, ledger TEXT, debit REAL, credit REAL);`);

  for (const [ledger, ob] of parseCsv(read('data/legacy_ledgers.csv')))
    db.run('INSERT INTO legacy_ledgers VALUES (?,?)', [ledger, Number(ob)]);
  for (const [type, no, date, ledger, dr, cr] of parseCsv(read('data/legacy_vouchers.csv')))
    db.run('INSERT INTO legacy_lines VALUES (?,?,?,?,?,?)', [type, Number(no), date, ledger, Number(dr), Number(cr)]);

  const target = JSON.parse(read(targetFile));
  for (const l of target.ledgers) db.run('INSERT INTO target_ledgers VALUES (?,?)', [l.name, l.opening]);
  for (const v of target.vouchers)
    for (const line of v.lines)
      db.run('INSERT INTO target_lines VALUES (?,?,?,?,?,?)', [v.type, v.no, v.date, line.ledger, line.debit, line.credit]);
  return db;
}

function run(db: Database, check: string) {
  const res = db.exec(checks[check]);
  if (!res.length) return [] as Record<string, unknown>[];
  const { columns, values } = res[0];
  return values.map((row) => Object.fromEntries(columns.map((c, i) => [c, row[i]])));
}

test.describe('Migration: clean target', () => {
  let db: Database;
  test.beforeAll(async () => { db = await buildDb('data/target_clean.json'); });

  for (const name of Object.keys(checks)) {
    test(`TC-MIG-CLEAN: ${name} finds no issues`, () => {
      expect(run(db, name), `${name} should return no rows`).toEqual([]);
    });
  }
});

test.describe('Migration: target with injected defects', () => {
  let db: Database;
  test.beforeAll(async () => { db = await buildDb('data/target_with_defects.json'); });

  test('TC-MIG-01: voucher count by type flags Contra (3 in legacy, 2 migrated)', () => {
    expect(run(db, 'voucher_count_by_type')).toEqual([{ voucher_type: 'Contra', legacy_count: 3, target_count: 2 }]);
  });

  test('TC-MIG-02: missing vouchers names Contra 2', () => {
    expect(run(db, 'missing_vouchers')).toEqual([{ voucher_type: 'Contra', voucher_no: 2, date: '2026-05-02' }]);
  });

  test('TC-MIG-03: duplicate check flags Payment 3 imported twice', () => {
    expect(run(db, 'duplicate_vouchers')).toEqual([{ voucher_type: 'Payment', voucher_no: 3, copies: 2 }]);
  });

  test('TC-MIG-04: opening balance check flags ICICI Bank (155,944.30 not migrated)', () => {
    expect(run(db, 'opening_balance_mismatch')).toEqual([
      { ledger: 'ICICI Bank A/c', legacy_opening: 155944.3, target_opening: 0 },
    ]);
  });

  test('TC-MIG-05: ledger name check flags the truncated 36-character ledger', () => {
    expect(run(db, 'ledger_name_mismatch')).toEqual([
      { legacy_ledger: 'Donation Received - Scholarship Fund', length: 36 },
    ]);
  });

  test('TC-MIG-06: closing balances differ for every ledger touched by a defect', () => {
    // Missing Contra 2 -> Cash, ICICI | ICICI opening = 0 -> ICICI
    // Duplicate Payment 3 (salary) -> Salary, ICICI | truncated name -> Donation ledger not found
    const ledgers = run(db, 'closing_balance_mismatch').map((r) => r.ledger).sort();
    expect(ledgers).toEqual(['Cash', 'Donation Received - Scholarship Fund', 'ICICI Bank A/c', 'Salary']);
  });

  test('TC-MIG-07: trial balance check catches the openings that no longer balance', () => {
    const parts = run(db, 'trial_balance_out_of_balance').map((r) => r.part);
    expect(parts).toEqual(['openings']);
  });

  test('TC-MIG-08: grand totals alone would NOT reveal the missing Contra (why detailed checks matter)', () => {
    // Contra 2 moves 5,000 from ICICI to Cash: it nets to zero in grand totals,
    // so "total debit = total credit" still passes for movements.
    const totals = db.exec('SELECT ROUND(SUM(debit),2), ROUND(SUM(credit),2) FROM target_lines')[0].values[0];
    expect(totals[0]).toBe(totals[1]);
    expect(run(db, 'missing_vouchers')).toHaveLength(1);
  });
});
