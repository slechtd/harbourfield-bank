![Harbourfield Bank](header.png)

# Harbourfield Bank

A fictional, frontend-only online banking application built primarily as a **System Under Test (SUT)** for the [Playwright Automation Framework](https://github.com/slechtd/playwright-automation).

The application provides a controlled environment for developing and demonstrating browser-based test automation, including authentication, account management, transactions and other typical banking workflows.

## Live Demo

https://slechtd.github.io/harbourfield-bank/

## Run locally as a static HTTP server

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Any static web server works; opening the files directly from disk does not.

## Application pages

| Page | Purpose |
|---|---|
| `index.html` | Login and demo data reset |
| `dashboard.html` | Account overview and recent transactions |
| `accounts.html` | Account list |
| `open-account.html` | Open a Current or Savings account |
| `account.html` | Account details, card controls and statement export |
| `transactions.html` | Transaction history, search and filtering |
| `transaction.html` | Transaction details |
| `transfer.html` | Transfers between accounts and users |
| `payees.html` | Manage saved payees |
| `profile.html` | Edit personal details and upload proof of address |
| `rates.html` | Exchange rates |
| `receipt.html` | Transfer receipt, opened in a new tab |

## Test accounts

| Username | Password | Account holder |
|---|---|---|
| `alice` | `Password123!` | Alice Morgan |
| `bob` | `Password123!` | Bob Byrne |

Alice has three accounts, 24 transactions and one saved payee. Bob has two accounts and 13 transactions.

## Supported use cases

The IDs provide a reference for mapping application functionality to automated tests.

### Access and session

| ID | The user can | Also covers |
|---|---|---|
| AUTH-01 | Log in | Empty fields, wrong credentials |
| AUTH-02 | Be locked out | After 3 wrong passwords in a row |
| AUTH-03 | Log out | A logout in one tab also applies to other tabs |
| AUTH-04 | Return to a requested page | Protected pages ask for login first |
| AUTH-05 | Be logged out for inactivity | After 10 minutes, with a message |
| AUTH-06 | Reset the demo data | From the login page; also unlocks accounts |

### Overview and accounts

| ID | The user can | Also covers |
|---|---|---|
| ACC-01 | View the dashboard | Total balance, open accounts, 5 recent transactions |
| ACC-02 | View accounts and one account | Another user's account shows "Account not found" |
| ACC-03 | Open a Current or Savings account | Name validation, confirm or cancel |
| ACC-04 | Rename an account | Name validation, confirm or cancel |
| ACC-05 | Close an account | Only at €0.00; history stays, no money can be received |
| ACC-06 | Freeze or unfreeze a debit card | Seeded Current accounts only; confirm or cancel |
| ACC-07 | Download a statement as CSV | From the account page |

### Transactions

| ID | The user can | Also covers |
|---|---|---|
| TXN-01 | Browse the transaction history | 10 per page |
| TXN-02 | Search and filter | Text or reference, account, type, dates; clear filters |
| TXN-03 | Sort by date or amount | Filters and sorting survive reload and Back |
| TXN-04 | View one transaction | Another user's transaction shows "Transaction not found" |
| TXN-05 | Open a transfer receipt in a new tab | Transfers only |

### Transfers and payees

| ID | The user can | Also covers |
|---|---|---|
| TRF-01 | Transfer between own accounts | Review, confirm or go back |
| TRF-02 | Pay another user | Name must match the IBAN; recipient sees the payment |
| TRF-03 | Have an invalid transfer rejected | Missing or bad amount, description over 35 characters, low balance |
| TRF-04 | Be stopped by the daily limit | €1,000 per day to other people |
| PAY-01 | Add a saved payee | Unknown, own, closed or duplicate IBAN; wrong name |
| PAY-02 | Pay a saved payee | From the Payees or Transfer page |
| PAY-03 | Remove a saved payee | Confirm or keep |

### Profile, rates and layout

| ID | The user can | Also covers |
|---|---|---|
| PRO-01 | Edit email, phone and address | Required fields and formats |
| PRO-02 | Upload a proof of address | Wrong type, empty file, over 2 MB |
| RAT-01 | View exchange rates | Loading, failure with "Try again", empty list |
| NAV-01 | Use the site on a narrow screen | Navigation behind the "Menu" button |

## Test data and reset

The application uses JSON files in `data/` as seed data. On first visit, they are copied into browser localStorage, where application changes are stored.

Use **Reset demo data** on the login page to restore the original state. A new browser context starts with an independent copy of the seed data.

After changing seed data, increment `DATA_VERSION` in `js/store.js`.