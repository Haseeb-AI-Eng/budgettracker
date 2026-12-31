# Dukaan | Budget Tracker

A Roman Urdu shop ledger for Pakistani retailers. Plain HTML, CSS and JavaScript. No server or packages required.

## Daily workflow

1. Enter opening stock as Kharidari with its original unit cost. Keep one unit per product, e.g. Chawal (kg). Record purchases before sales on the same date.
2. Choose Bikri, select an existing product and enter quantity and selling rate. Confirm Cash or Online manually, or choose Udhaar and enter a unique customer name or phone.
3. Record operating costs under Kharcha. Use Wasooli for customer repayments with the same customer identifier.
4. Select a date and Din, Hafta (Monday through Sunday), Mahina or Sab. Inventory and receivables show closing balances. Undo removes the last entry entered.

## Accounting

Net profit = sales including credit sales minus weighted average cost of units sold minus expenses. Buying inventory changes its value and quantity. Collections count toward receipts only. Cash and Online display incoming receipts, not account balances. Figures are shown in PKR rounded to two decimals. Supplier credit, bank integration, tax filing and returns are outside this version.

## Cloud and mobile

One shared password, one shop. The server uses pg with Neon and a 24-hour signed HttpOnly session. Set DATABASE_URL and DUKAAN_PASSWORD as sensitive Vercel production variables. Use a random password and rotate it to invalidate sessions. First login creates dukaan_ledger_v1. Never commit secrets or backups.

The app checks for updates every 30 seconds while visible. Concurrent changes are rejected. Reload before retrying. The ledger is a versioned JSON snapshot for small shops. Every save sends the whole ledger. Use regular backups and migrate to individual transaction rows before approaching server request size limits.

On the original device, sign in and import browser entries into an empty ledger before adding new records. The local copy remains on that device. Restore replaces the entire shared ledger. Keep exported files private.

## Development

Run npm ci and npm test. Use vercel dev with separate development credentials and a test database. Deploy the repository root on Vercel as Other, with no build command. Mobile layouts stack report fields and support decimal input.

Transactions show weekday, date and Pakistan time. The time defaults to the current Pakistan time and can be adjusted before saving. Older entries without a time show the weekday and date only. Same-day costing follows entry order.

Common product names suggest a unit. Check or change it on the first entry, then use the same product name to reuse that unit. For unknown products select a unit once. Older records show suggested labels until a unit is saved. No quantities or prices are converted. Use distinct names for distinct packaging.

Payment status is current even in older reports. Done records the outstanding sale amount on the day of collection. Pending reopens that amount. Separate customer recoveries apply to oldest outstanding sales first. Reverse a separate collection on its own row. Purchase and expense statuses track outgoing payments without changing costs or stock.
