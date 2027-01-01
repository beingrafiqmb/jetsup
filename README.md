# Jetsup Books

Accounting, GST invoicing, tour bookings and collections for **Jetsup Holidays**, a tours & travels company: domestic and international tour packages, MICE and corporate events, air ticketing, and hotel, cab and visa services.

* **Frontend**: static HTML/CSS/JS, hosted free on **GitHub Pages**
* **Database**: a **Google Sheet** (each table is its own tab, headers created automatically)
* **Backend**: one **Google Apps Script** file (`backend/Code.gs`) deployed as a Web App

There is no server to maintain. Your data stays in your own Google Drive.

---

## Features

| Area | What you get |
|---|---|
| **Customers** | Corporates, individuals & families, and other travel agents (B2B). GSTIN, PAN and state auto-filled from the GSTIN; credit limit, credit days, TDS % and overdue-interest flag |
| **Bookings & tours** | One tour file per booking (`BK/26-27/0001`): trip type, destination, travel dates, pax, traveller names, GST scheme and agreed package value. An **advance & instalment schedule** (one click suggests 30% now and the balance 21 days before departure) with paid, overdue and unpaid status, a printable / emailable payment schedule, and reminders on the dashboard |
| **Profit per booking** | Every invoice, receipt, credit note, supplier bill and expense can be tagged to a booking. The booking page shows sale, collected, to-collect, supplier cost and gross margin, and warns when pure-agent air fares billed do not match what the airline charged |
| **Tour GST, chosen per invoice** | **Tour operator 5% without ITC** (SAC 998555, the invoice prints the declaration) or **standard rates with ITC** (e.g. 18% for MICE, service fees). When a supplier bill is tagged to a 5% tour, its ITC defaults to *No* |
| **Pure-agent reimbursements** | Air fares, visa / embassy fees and similar costs recovered at actual are billed as pure-agent lines: no GST, excluded from taxable value (Rule 33), and routed through a *Pure Agent Reimbursements* clearing ledger against the airline / consolidator bill |
| **TCS on overseas packages** | TCS is suggested automatically on overseas tour packages (2% from 1 April 2026, Sec 394 of the Income-tax Act 2025; the rate is set in Settings). It is added to the invoice total, posted to *TCS Payable*, printed with the buyer's PAN, and listed in the **TCS Collected** report for Form 27EQ |
| **GST invoices** | CGST+SGST or IGST picked automatically from the place of supply. Travel details block (destination, dates, pax, travellers, booking ref), HSN/SAC tax summary, amount in words, bank details, a UPI QR code and FY-wise numbering (e.g. `JET/26-27/0001`). Print or save as PDF, or email with the PDF attached |
| **Receipts & TDS** | Settle receipts invoice by invoice, or use "Settle selected with TDS", which works out TDS on the taxable value. Advances and unapplied credits are tracked, and the TDS receivable report runs quarter-wise for 26AS matching |
| **Credit notes** | Cancellations and refunds, service deficiency credits and billing corrections, adjusted against the invoice and reported in GSTR-1 (CDNR/CDNUR) |
| **Credit control** | Limit utilisation, overdue amounts, the oldest overdue invoice, and credit hold or release. Includes follow-up notes with promise-to-pay tracking and one-click reminder emails with the statement attached |
| **Interest on overdue** | Day-by-day interest on unpaid balances after the due date, allowing for part-payments, grace days and a minimum amount. Generates interest invoices with GST, and never charges the same period twice |
| **Purchases** | Vendors (hotels, airlines / consolidators, transporters, DMCs, venues), purchase bills tagged to bookings with ITC (including ineligible ITC and reverse charge), vendor payments with TDS deduction, and quick expenses |
| **Banking & cash flow** | Bank and cash balances, contra transfers, an actual cash flow statement, and a 13-week cash forecast that includes booking instalments not yet invoiced |
| **Accounting** | Tally-style chart of accounts with groups, double-entry postings generated from every document, journal vouchers (including write-offs against invoices), ledgers, day book, opening balances and a period lock |
| **GST compliance** | GSTR-1 (B2B, B2CL, B2CS, exports, CDNR, CDNUR, HSN B2B/B2C, documents issued) with a portal JSON and CSV export. GSTR-3B with the ITC set-off order of Sec 49. ITC register with GSTR-2B CSV reconciliation |
| **Reports** | P&L, Balance Sheet, Trial Balance, AR and AP aging, customer statement, sales and purchase registers, TDS receivable and payable, **booking profitability** (by trip type and by booking), **advances & instalments due**, **TCS collected**, and revenue by customer. Every report can be exported to CSV or printed |
| **Security** | User logins with Admin, Accountant and Viewer roles, salted password hashes, session tokens, login lock-out, an audit log of every change, and protection against formulas being injected into the Sheet |

---

## Running alongside Cybersoft Books

Jetsup Books is a separate copy of the app. Give it its own Google Sheet, its own Apps Script deployment and its own GitHub repository (e.g. `jetsup-books`). Never point it at the Cybersoft Sheet.

Both apps can live under the same GitHub account (`https://<you>.github.io/cybersoft-books/` and `https://<you>.github.io/jetsup-books/`). They store their login and connection details under different browser keys, so signing in to one does not affect the other.

## Setup (about 15 minutes)

### 1. Create the Google Sheet and backend

1. Go to <https://sheets.new> and name the sheet, e.g. **Jetsup Books DB**.
2. Open **Extensions → Apps Script**.
3. Delete the sample code and paste the full contents of [`backend/Code.gs`](backend/Code.gs). Save.
4. In the function dropdown, choose **`setup`** and click **Run**. Approve the permissions when Google asks.
   This creates every tab with its header row. It also creates the first login: **`admin` / `Admin@123`**, and you must change that password on first sign-in.
5. Click **Deploy → New deployment**, choose the type **Web app**, and set:
   * **Execute as:** *Me*
   * **Who has access:** *Anyone* (the app does its own login. Your Sheet itself stays private.)
6. Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.

> Updating the backend later: paste the new code, then go to **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.

### 2. Host the dashboard on GitHub Pages

1. Create a new GitHub repository, e.g. `jetsup-books`. A private repository needs a paid GitHub plan for Pages, so a public one is fine because no data lives in the code.
2. Upload everything in this folder (`index.html`, `css/`, `js/`, `assets/`, `backend/`, `README.md`).
3. Go to **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save**.
4. After about a minute your dashboard is live at `https://<your-username>.github.io/jetsup-books/`.

### 3. Connect and sign in

* Open the site, paste the Web App URL and click **Connect**, then sign in as `admin`.
* *Optional:* put the URL in `js/config.js` (`API_URL: '…/exec'`) so other users never see the connect screen.
* Go to **Settings** and fill in your GSTIN, state, address, bank details and UPI ID. Your **state** decides whether invoices carry CGST+SGST or IGST.
* Go to **Users & roles** and create logins for your team.

### Try it without a backend

On the connect screen, click **"try the demo with sample data"**. It loads sample corporates, a family and a B2B agent, eight tour bookings (Goa offsite, Bali incentive, Jaipur conference, Dubai family trip, Kashmir group, air tickets, an upcoming Singapore retreat and an enquiry) with invoices, advances, supplier bills and expenses, and keeps all of it in that browser only. You can reset it from **Settings → Period lock & data**.

---

## Daily workflow

1. **New enquiry / confirmation**: create a **Booking** (customer, destination, dates, pax, travellers, package value) and click *Suggest* to build the payment schedule. Print or email the schedule to the customer.
2. **Advance received**: on the booking, click **Record advance / payment**. GST on tour services is due when an advance is received, so raise the tax invoice from the booking (**+ Invoice**) at the same time. The booking's GST scheme, destination, dates, pax and TCS are filled in for you.
3. **Invoice lines**: tour package / service lines carry GST. Tick **Pure agent reimbursement** for air fares and visa fees recovered at actual cost.
4. **Supplier costs**: enter hotel, transport, DMC and airline bills with **Cost of booking / tour** selected, then pay them from **Payments made** (TDS deducted).
5. **After the trip**: check the booking margin and mark it **Completed**. Cancellations go through a credit note from the booking.
6. **Collections**: work from **Credit control** (reminders, notes, holds). Run **Interest on overdue** monthly.
7. **GST**: before the 11th, download the **GSTR-1** JSON. Before the 20th, check **GSTR-3B**, reconcile **ITC & 2B**, then set the **lock date** in Settings.

## Google Sheet structure

Tabs (created automatically): `Settings`, `Users`, `Accounts`, `Customers`, `Vendors`, `Items`, `Bookings` (tour files; the instalment schedule is stored as JSON text), `Invoices`, `InvoiceLines`, `Receipts`, `CreditNotes`, `CreditNoteLines`, `Bills`, `BillLines`, `Payments`, `Expenses`, `Journals`, `JournalLines`, `Allocations` (which payment settled which invoice), `FollowUps` and `AuditLog`.

* Prefer making changes **through the dashboard**. Editing the Sheet by hand works, but skips validation.
* Running `setup` again is safe. It only adds missing tabs and columns. The **Jetsup Books** menu in the Sheet has *Setup / repair sheets* and *Reset admin password*.
* Ledgers are derived from documents (invoices, receipts, bills and so on), so the Trial Balance always tallies. There is no separate journal to keep in sync.

## Notes & limits

* **GST**: confirm SAC codes and rates with your CA. Defaults: tour operator `998555` (5% without ITC, or 18% with ITC), MICE / event management `998596` at 18%, air ticket booking fee `998551`, hotel booking fee `998552`, other reservation / visa assistance `998559` at 18%, and cab / coach hire `996601` at 5% without ITC. Change any of these in **Items & services**. The place of supply for domestic tour services follows Sec 12 of the IGST Act; check it for events held in another state.
* **Pure agent**: treat a cost as a pure-agent reimbursement only when the conditions of Rule 33 are met (contract with the customer, invoice in the customer's name or on their behalf, recovered at actual, shown separately). Otherwise bill it as part of the taxable package.
* **TCS**: the app applies the rate you set (default 2%) to the whole invoice value including GST and reimbursements. Deposit it by the 7th of the following month and file Form 27EQ. Record the deposit as a journal: Dr *TCS Payable*, Cr *Bank*.
* **Foreign-currency supplier invoices** (DMCs abroad) are entered in rupees at the rate actually paid. Import the GSTR-1 JSON into the portal or offline tool and review it before filing. Invoice numbers must stay within 16 characters, and the settings page enforces this.
* **Reports for 5% tour invoices**: GST on purchases tagged to those tours is not claimed, and the booking margin counts it as a cost.
* **E-invoicing (IRN)** is not included. Add it if your turnover crosses ₹5 Cr.
* **Email** uses your Google account's MailApp quota: about 100/day on Gmail, 1,500/day on Google Workspace.
* **Scale**: comfortable for tens of thousands of documents. All data loads at login and reports are computed in the browser, so they are instant.
* **Backups**: Google Sheets keeps version history. You can also download a full JSON backup from **Settings → Period lock & data**.
