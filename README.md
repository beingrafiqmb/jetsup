# Cybersoft Books

Accounting, GST billing and credit management for **Cybersoft Technologies**, built for an ISP that sells Internet Leased Lines (ILL), P2P / NLD circuits and bandwidth.

* **Frontend**: static HTML/CSS/JS, hosted free on **GitHub Pages**
* **Database**: a **Google Sheet** (each table is its own tab, headers created automatically)
* **Backend**: one **Google Apps Script** file (`backend/Code.gs`) deployed as a Web App

There is no server to maintain. Your data stays in your own Google Drive.

---

## Features

| Area | What you get |
|---|---|
| **Customers & circuits** | Customer master with GSTIN, PAN and state auto-filled from the GSTIN; credit limit, credit days, TDS % and overdue-interest flag. Circuit register (circuit ID, bandwidth, A-end/B-end for P2P/NLD, installation state for place of supply, PO and contract expiry) |
| **Recurring billing** | Monthly, quarterly, half-yearly or yearly cycles, billed in advance or in arrears. First bills are pro-rated for mid-month activation, with calendar or anniversary alignment. One click generates every due invoice, grouped per customer and place of supply |
| **Usage billing** | Burstable plans billed on the 95th percentile above the commit (₹ per Mbps) and data plans billed per GB, from monthly usage records |
| **GST invoices** | CGST+SGST or IGST picked automatically from the place of supply. Covers SEZ and export under LUT, HSN/SAC tax summary, amount in words, bank details, a UPI QR code, round-off and FY-wise numbering (e.g. `CST/26-27/0001`). Print or save as PDF, or email with the PDF attached |
| **Receipts & TDS** | Settle receipts invoice by invoice, or use "Settle selected with TDS", which works out TDS on the taxable value. Advances and unapplied credits are tracked, and the TDS receivable report runs quarter-wise for 26AS matching |
| **Credit notes** | SLA and downtime credits, billing corrections and pro-rata refunds, adjusted against the invoice and reported in GSTR-1 (CDNR/CDNUR) |
| **Credit control** | Limit utilisation, overdue amounts, the oldest overdue invoice, and credit hold or release. Includes follow-up notes with promise-to-pay tracking and one-click reminder emails with the statement attached |
| **Interest on overdue** | Day-by-day interest on unpaid balances after the due date, allowing for part-payments, grace days and a minimum amount. Generates interest invoices with GST, and never charges the same period twice |
| **Purchases** | Vendors, purchase bills with ITC (including ineligible ITC and reverse charge), vendor payments with TDS deduction, and quick expenses |
| **Banking & cash flow** | Bank and cash balances, contra transfers, an actual cash flow statement, and a 13-week cash forecast |
| **Accounting** | Tally-style chart of accounts with groups, double-entry postings generated from every document, journal vouchers (including write-offs against invoices), ledgers, day book, opening balances and a period lock |
| **GST compliance** | GSTR-1 (B2B, B2CL, B2CS, exports, CDNR, CDNUR, HSN B2B/B2C, documents issued) with a portal JSON and CSV export. GSTR-3B with the ITC set-off order of Sec 49. ITC register with GSTR-2B CSV reconciliation |
| **Reports** | P&L, Balance Sheet, Trial Balance, AR and AP aging, customer statement, sales and purchase registers, TDS receivable and payable, MRR and circuit analytics, and revenue by customer. Every report can be exported to CSV or printed |
| **Security** | User logins with Admin, Accountant and Viewer roles, salted password hashes, session tokens, login lock-out, an audit log of every change, and protection against formulas being injected into the Sheet |

---

## Setup (about 15 minutes)

### 1. Create the Google Sheet and backend

1. Go to <https://sheets.new> and name the sheet, e.g. **Cybersoft Books DB**.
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

1. Create a new GitHub repository, e.g. `cybersoft-books`. A private repository needs a paid GitHub plan for Pages, so a public one is fine because no data lives in the code.
2. Upload everything in this folder (`index.html`, `css/`, `js/`, `assets/`, `backend/`, `README.md`).
3. Go to **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save**.
4. After about a minute your dashboard is live at `https://<your-username>.github.io/cybersoft-books/`.

### 3. Connect and sign in

* Open the site, paste the Web App URL and click **Connect**, then sign in as `admin`.
* *Optional:* put the URL in `js/config.js` (`API_URL: '…/exec'`) so other users never see the connect screen.
* Go to **Settings** and fill in your GSTIN, state, address, bank details and UPI ID. Your **state** decides whether invoices carry CGST+SGST or IGST.
* Go to **Users & roles** and create logins for your team.

### Try it without a backend

On the connect screen, click **"try the demo with sample data"**. It loads sample customers, circuits, eight months of invoices, payments and bills, and keeps all of it in that browser only. You can reset it from **Settings → Period lock & data**.

---

## Daily workflow

1. **Masters**: add Customers, then add their Circuits & plans (MRC, cycle, start date). For circuits you have already been billing, set **"Already billed up to"**.
2. **1st of every month**: open **Recurring billing**, review the preview and click **Generate invoices**. Email them from each invoice page.
3. **Usage plans**: add the 95th-percentile or GB figures in **Usage records** before billing them.
4. **Money in**: use **Payments received**. Pick the invoices, then click **Settle selected with TDS**.
5. **Money out**: enter **Bills** (with ITC), **Payments made** (TDS deducted) and **Expenses**.
6. **Collections**: work from **Credit control** (reminders, notes, holds). Run **Interest on overdue** monthly.
7. **GST**: before the 11th, download the **GSTR-1** JSON. Before the 20th, check **GSTR-3B**, reconcile **ITC & 2B**, then set the **lock date** in Settings.

## Google Sheet structure

Tabs (created automatically): `Settings`, `Users`, `Accounts`, `Customers`, `Vendors`, `Items`, `Subscriptions`, `Usage`, `Invoices`, `InvoiceLines`, `Receipts`, `CreditNotes`, `CreditNoteLines`, `Bills`, `BillLines`, `Payments`, `Expenses`, `Journals`, `JournalLines`, `Allocations` (which payment settled which invoice), `FollowUps` and `AuditLog`.

* Prefer making changes **through the dashboard**. Editing the Sheet by hand works, but skips validation.
* Running `setup` again is safe. It only adds missing tabs and columns. The **Cybersoft Books** menu in the Sheet has *Setup / repair sheets* and *Reset admin password*.
* Ledgers are derived from documents (invoices, receipts, bills and so on), so the Trial Balance always tallies. There is no separate journal to keep in sync.

## Notes & limits

* **GST**: check HSN/SAC codes with your CA. Defaults: ILL `998422`, leased circuit/P2P `998414`, IP transit `998421`. For leased circuits, the place of supply is where the circuit is installed (Sec 12(11) IGST Act), so set **Installation state** on the circuit. Import the GSTR-1 JSON into the portal or offline tool and review it before filing. Invoice numbers must stay within 16 characters, and the settings page enforces this.
* **E-invoicing (IRN)** is not included. Add it if your turnover crosses ₹5 Cr.
* **Email** uses your Google account's MailApp quota: about 100/day on Gmail, 1,500/day on Google Workspace.
* **Scale**: comfortable for tens of thousands of documents. All data loads at login and reports are computed in the browser, so they are instant.
* **Backups**: Google Sheets keeps version history. You can also download a full JSON backup from **Settings → Period lock & data**.
