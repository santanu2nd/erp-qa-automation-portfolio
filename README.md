# ERP QA Automation Portfolio

[![Playwright tests](https://github.com/santanu2nd/erp-qa-automation-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/santanu2nd/erp-qa-automation-portfolio/actions/workflows/ci.yml)

Automated testing of a mini-ERP **bank reconciliation** module with **Playwright + TypeScript**: UI, REST API and **data-migration** checks in one suite, run on every push by GitHub Actions.

It mirrors the testing I do on enterprise ERP software every day: bank reconciliation, financial calculations, API validation, and checking that migrated accounting data matches its source.

**Author:** Santanu Biswas · Software QA Engineer · [LinkedIn](https://www.linkedin.com/in/santanu7biswas)

---

## At a glance

| Area | What is tested | Tests |
|---|---|---|
| **UI** (Playwright, Page Object Model) | Login, adding and deleting entries, balances, validation, boundary values, XSS, end-to-end reconciliation | 27 |
| **API** (Playwright `request`) | Auth (401), schema, CRUD status codes (200/201/204/400/404), validation messages, malformed JSON, totals consistency | 17 |
| **Data migration** (SQL on SQLite via sql.js) | Legacy export vs migrated data: counts by voucher type, missing and duplicate vouchers, opening and closing balances, truncated names, trial balance | 15 |
| **Known defect tracking** | BUG-001 is tracked by two `test.fail()` tests that turn red the moment the bug is fixed | 2 of the above |

**59 tests · about 25 seconds · runs in CI on every push.**

## Why these tests

- **Boundary values and negative cases**, not just happy paths: 0, 0.01, max, max + 0.01, 100 vs 101 characters, wrong types, future dates.
- **End-to-end business flow:** recording a missing bank charge in the books changes the reconciliation status to *Reconciled*.
- **Data migration testing done properly:** the checks are first run against a clean migration (they must all pass), then against a migration with 4 injected defects (each must be caught). A check that never fails proves nothing.
- **TC-MIG-08 shows why grand totals are not enough:** a missing bank-to-bank transfer nets to zero in total debits and credits, so only voucher-level checks find it.
- **A real defect, documented:** [BUG-001](docs/bug-reports/BUG-001.md). Amounts typed with thousands separators ("1,250.00") are saved as 1.00.

## Project structure

```
demo-app/server.js          System under test: a small mini-ERP app (Node, no dependencies)
pages/                      Page Object Model: LoginPage, TransactionsPage, ReconciliationPage
tests/fixtures.ts           Shared fixtures: data reset, signed-in session, API token
tests/ui/                   UI tests
tests/api/                  REST API tests
tests/data/                 Data-migration tests
sql/migration_checks.sql    The SQL reconciliation checks (readable on their own)
data/                       Legacy CSV export, clean target, target with injected defects
docs/                       Test plan, test cases, bug report
.github/workflows/ci.yml    CI pipeline
```

## Run it

Requires Node.js 20 or later.

```bash
npm install
npx playwright install chromium
npx playwright test            # all 59 tests (starts the demo app automatically)
npx playwright test --project=api
npx playwright show-report     # HTML report with traces for any failure
```

To try the app by hand: `npm start`, then open http://localhost:3000 and sign in as `qa.user` / `Test@123`.

## Documentation

- [Test plan](docs/test-plan.md): scope, approach, risks, entry and exit criteria
- [Test cases](docs/test-cases.md): every test ID with its purpose and technique
- [BUG-001](docs/bug-reports/BUG-001.md): defect report in Jira style

## Tools

Playwright · TypeScript · Node.js · SQL (SQLite via sql.js) · GitHub Actions · Page Object Model
