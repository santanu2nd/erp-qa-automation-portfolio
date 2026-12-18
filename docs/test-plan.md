# Test Plan: MiniERP Bank Reconciliation

## 1. Objective
Verify that bank book entries, the reconciliation summary and the REST API behave correctly, and that accounting data migrated from a legacy system matches its source.

## 2. Scope
**In scope**
- Authentication: UI session and API bearer token
- Bank book entries: add, list, delete, balance calculation, validation
- Reconciliation: matching rules (type + amount), difference, status, unmatched lists
- REST API: `/api/login`, `/api/transactions` (GET, POST, DELETE), `/api/reconciliation`, `/api/bank-statement`
- Data migration: legacy CSV export vs migrated target (counts, vouchers, balances, names, trial balance)

**Out of scope**
- Performance and load testing
- Cross-browser runs (Chromium only in this version)
- Multi-user and concurrency scenarios

## 3. Approach
| Level | Technique | Tooling |
|---|---|---|
| UI | Functional, negative, boundary value analysis, end-to-end flow, basic security (XSS) | Playwright, Page Object Model |
| API | Status codes, schema, validation messages, auth, malformed input, cross-endpoint consistency | Playwright `request` |
| Data | Reconciliation by SQL: aggregate and record-level, run against clean data and against injected defects | SQLite (sql.js) |

Test data is reset to a known seed before every test (`POST /api/reset`), so tests are independent and repeatable.

## 4. Risks and how they are covered
| Risk | Impact | Covered by |
|---|---|---|
| Wrong amount saved silently | Financial misstatement | TC-TXN-05 to 15, TC-API-07 to 13, BUG-001 |
| Reconciliation matches the wrong entries | Bank and books appear to agree when they don't | TC-REC-02 to 04, TC-API-17 |
| Unauthenticated access to financial data | Data exposure | TC-LOGIN-05, TC-API-01 to 03 |
| Migration drops or duplicates vouchers | Balances wrong after go-live | TC-MIG-01 to 03, TC-MIG-08 |
| Opening balances not migrated | Every running balance wrong | TC-MIG-04, TC-MIG-06 |

## 5. Entry and exit criteria
- **Entry:** the app starts and `/login` responds.
- **Exit:** all tests pass. Known defects are tracked by `test.fail()` with a linked bug report. No open High-severity defect without a ticket.

## 6. Deliverables
Automated suite, HTML report with traces (`npx playwright show-report`), test cases ([test-cases.md](test-cases.md)), bug reports ([bug-reports/](bug-reports/)).
