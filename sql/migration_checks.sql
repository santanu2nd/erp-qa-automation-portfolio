-- Data migration reconciliation checks: legacy (Tally-style) export vs migrated target.
-- Each check returns ONLY the rows that indicate a problem. Empty result = check passed.
-- Tables (loaded by tests/data/migration.spec.ts):
--   legacy_ledgers(ledger, opening_balance)
--   legacy_lines(voucher_type, voucher_no, date, ledger, debit, credit)
--   target_ledgers(ledger, opening_balance)
--   target_lines(voucher_type, voucher_no, date, ledger, debit, credit)

-- name: voucher_count_by_type
-- Why: a whole voucher type can fail to import (e.g. every Contra rejected) while grand totals still look fine.
WITH l AS (SELECT voucher_type, COUNT(DISTINCT voucher_no) AS n FROM legacy_lines GROUP BY voucher_type),
     t AS (SELECT voucher_type, COUNT(DISTINCT voucher_no) AS n FROM target_lines GROUP BY voucher_type)
SELECT l.voucher_type, l.n AS legacy_count, COALESCE(t.n, 0) AS target_count
FROM l LEFT JOIN t ON t.voucher_type = l.voucher_type
WHERE COALESCE(t.n, 0) <> l.n;

-- name: missing_vouchers
-- Why: names the exact vouchers to re-import.
SELECT DISTINCT l.voucher_type, l.voucher_no, l.date
FROM legacy_lines l
LEFT JOIN target_lines t ON t.voucher_type = l.voucher_type AND t.voucher_no = l.voucher_no
WHERE t.voucher_no IS NULL
ORDER BY l.voucher_type, l.voucher_no;

-- name: duplicate_vouchers
-- Why: re-running a sync can import the same voucher twice and inflate balances.
SELECT voucher_type, voucher_no, COUNT(*) / 2 AS copies   -- each voucher has 2 lines in this dataset
FROM target_lines
GROUP BY voucher_type, voucher_no
HAVING COUNT(*) > (SELECT COUNT(*) FROM legacy_lines l
                   WHERE l.voucher_type = target_lines.voucher_type AND l.voucher_no = target_lines.voucher_no);

-- name: opening_balance_mismatch
-- Why: if opening balances are not carried over, every running balance and the Balance Sheet are wrong.
SELECT l.ledger, l.opening_balance AS legacy_opening, t.opening_balance AS target_opening
FROM legacy_ledgers l
JOIN target_ledgers t ON t.ledger = l.ledger
WHERE ROUND(l.opening_balance, 2) <> ROUND(t.opening_balance, 2);

-- name: ledger_name_mismatch
-- Why: truncated or renamed ledgers break look-ups and reports (e.g. long names cut at a column limit).
SELECT l.ledger AS legacy_ledger, LENGTH(l.ledger) AS length
FROM legacy_ledgers l
LEFT JOIN target_ledgers t ON t.ledger = l.ledger
WHERE t.ledger IS NULL;

-- name: closing_balance_mismatch
-- Why: the final proof. Opening + movements must equal the legacy closing balance for every ledger.
WITH lc AS (
  SELECT g.ledger, ROUND(g.opening_balance + COALESCE(SUM(x.debit - x.credit), 0), 2) AS closing
  FROM legacy_ledgers g LEFT JOIN legacy_lines x ON x.ledger = g.ledger GROUP BY g.ledger),
tc AS (
  SELECT g.ledger, ROUND(g.opening_balance + COALESCE(SUM(x.debit - x.credit), 0), 2) AS closing
  FROM target_ledgers g LEFT JOIN target_lines x ON x.ledger = g.ledger GROUP BY g.ledger)
SELECT lc.ledger, lc.closing AS legacy_closing, tc.closing AS target_closing
FROM lc LEFT JOIN tc ON tc.ledger = lc.ledger
WHERE tc.closing IS NULL OR tc.closing <> lc.closing;

-- name: trial_balance_out_of_balance
-- Why: total debits must equal total credits in the target, for openings and for movements.
SELECT 'movements' AS part, ROUND(SUM(debit), 2) AS total_debit, ROUND(SUM(credit), 2) AS total_credit
FROM target_lines HAVING ROUND(SUM(debit), 2) <> ROUND(SUM(credit), 2)
UNION ALL
SELECT 'openings', ROUND(SUM(CASE WHEN opening_balance > 0 THEN opening_balance ELSE 0 END), 2),
       ROUND(-SUM(CASE WHEN opening_balance < 0 THEN opening_balance ELSE 0 END), 2)
FROM target_ledgers
HAVING ROUND(SUM(opening_balance), 2) <> 0;
