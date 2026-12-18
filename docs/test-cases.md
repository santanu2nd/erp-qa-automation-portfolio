# Test Cases

Generated from the test titles (`npx playwright test --list`). Test IDs match the code.

| Layer | ID | Area | What it checks | Technique |
|---|---|---|---|---|
| UI | TC-LOGIN-01 | Login @smoke | valid credentials open the Transactions page | Functional |
| UI | TC-LOGIN-02 | Login @smoke | wrong password shows an error and stays on login | Negative |
| UI | TC-LOGIN-03 | Login @smoke | empty fields are rejected | Negative |
| UI | TC-LOGIN-04 | Login @smoke | username is case-sensitive | Functional |
| UI | TC-LOGIN-05 | Login @smoke | protected pages redirect to login when signed out | Functional |
| UI | TC-LOGIN-06 | Login @smoke | logout ends the session | Functional |
| UI | TC-REC-01 | Bank reconciliation | seed data shows one unmatched bank line (bank charges) @smoke | Functional |
| UI | TC-REC-02 | Bank reconciliation | recording the bank charge in the books reconciles the account (end-to-end) | End-to-end |
| UI | TC-REC-03 | Bank reconciliation | a book entry with no bank line is listed as unmatched | Functional |
| UI | TC-REC-04 | Bank reconciliation | same amount but wrong type (Dr vs Cr) does not match | Negative |
| UI | TC-TXN-01 | Bank book entries | seed data and book balance are shown @smoke | Functional |
| UI | TC-TXN-02 | Bank book entries | adding a Dr entry adds a row and increases the balance | Functional |
| UI | TC-TXN-03 | Bank book entries | adding a Cr entry decreases the balance | Functional |
| UI | TC-TXN-04 | Bank book entries | deleting an entry removes the row and updates the balance | Functional |
| UI | TC-TXN-05 | Bank book entries / Validation (negative) | missing description | Negative |
| UI | TC-TXN-06 | Bank book entries / Validation (negative) | zero amount | Negative |
| UI | TC-TXN-07 | Bank book entries / Validation (negative) | negative amount | Negative |
| UI | TC-TXN-08 | Bank book entries / Validation (negative) | text in amount | Negative |
| UI | TC-TXN-09 | Bank book entries / Validation (negative) | three decimal places | Negative |
| UI | TC-TXN-10 | Bank book entries / Validation (negative) | future date is rejected | Negative |
| UI | TC-TXN-11 | Bank book entries / Validation (negative) | description over 100 characters is rejected | Negative |
| UI | TC-TXN-12 | Bank book entries / Boundary values | minimum amount 0.01 is accepted | Boundary value |
| UI | TC-TXN-13 | Bank book entries / Boundary values | maximum amount 9,999,999.99 is accepted | Boundary value |
| UI | TC-TXN-14 | Bank book entries / Boundary values | 10,000,000.00 (max + 0.01) is rejected | Boundary value |
| UI | TC-TXN-15 | Bank book entries / Boundary values | description of exactly 100 characters is accepted | Boundary value |
| UI | TC-TXN-16 | Bank book entries | HTML in description is shown as text, not executed (XSS check) | Security |
| UI | TC-TXN-17 | Bank book entries | amount with thousands separator "1,250.00" is saved as 1250 [BUG-001] | Known defect (test.fail) |
| API | TC-API-01 | Auth | request without a token returns 401 | Negative |
| API | TC-API-02 | Auth | wrong credentials return 401 | Negative |
| API | TC-API-03 | Auth | invalid token returns 401 | Negative |
| API | TC-API-04 | GET /api/transactions | returns the seed list with the expected schema @smoke | Functional |
| API | TC-API-05 | GET /api/transactions | GET by id returns one entry; unknown id returns 404 | Negative |
| API | TC-API-06 | POST /api/transactions | valid entry returns 201 and is persisted | Functional |
| API | TC-API-07 | POST /api/transactions | amount sent as a numeric string is accepted | Functional |
| API | TC-API-08 | POST /api/transactions | missing description returns 400 with a clear message | Negative |
| API | TC-API-09 | POST /api/transactions | invalid type returns 400 with a clear message | Negative |
| API | TC-API-10 | POST /api/transactions | bad date format returns 400 with a clear message | Negative |
| API | TC-API-11 | POST /api/transactions | zero amount returns 400 with a clear message | Negative |
| API | TC-API-12 | POST /api/transactions | missing amount returns 400 with a clear message | Negative |
| API | TC-API-13 | POST /api/transactions | several invalid fields return all errors at once | Negative |
| API | TC-API-14 | POST /api/transactions | malformed JSON returns 400 | Negative |
| API | TC-API-15 | POST /api/transactions | comma amount "1,250.00" should be stored as 1250 [BUG-001] | Known defect (test.fail) |
| API | TC-API-16 | DELETE /api/transactions/:id | delete returns 204; a second delete returns 404 | Negative |
| API | TC-API-17 | GET /api/reconciliation | reconciliation totals agree with the raw data | Functional |
| DATA | TC-MIG-CLEAN | Migration: clean target | voucher_count_by_type finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | missing_vouchers finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | duplicate_vouchers finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | opening_balance_mismatch finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | ledger_name_mismatch finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | closing_balance_mismatch finds no issues | Data reconciliation |
| DATA | TC-MIG-CLEAN | Migration: clean target | trial_balance_out_of_balance finds no issues | Data reconciliation |
| DATA | TC-MIG-01 | Migration: target with injected defects | voucher count by type flags Contra (3 in legacy, 2 migrated) | Data reconciliation |
| DATA | TC-MIG-02 | Migration: target with injected defects | missing vouchers names Contra 2 | Data reconciliation |
| DATA | TC-MIG-03 | Migration: target with injected defects | duplicate check flags Payment 3 imported twice | Data reconciliation |
| DATA | TC-MIG-04 | Migration: target with injected defects | opening balance check flags ICICI Bank (155,944.30 not migrated) | Data reconciliation |
| DATA | TC-MIG-05 | Migration: target with injected defects | ledger name check flags the truncated 36-character ledger | Data reconciliation |
| DATA | TC-MIG-06 | Migration: target with injected defects | closing balances differ for every ledger touched by a defect | Data reconciliation |
| DATA | TC-MIG-07 | Migration: target with injected defects | trial balance check catches the openings that no longer balance | Data reconciliation |
| DATA | TC-MIG-08 | Migration: target with injected defects | grand totals alone would NOT reveal the missing Contra (why detailed checks matter) | Data reconciliation |

**Total: 59 tests**
