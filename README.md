# Dukaan | Budget Tracker

A Roman Urdu shop ledger for Pakistani retailers. Plain HTML, CSS and JavaScript. No server or packages required.

## Daily workflow

1. Enter opening stock as Kharidari with its original unit cost. Keep one unit per product, e.g. Chawal (kg). Record purchases before sales on the same date.
2. Choose Bikri, select an existing product and enter quantity and selling rate. Confirm Cash or Online manually, or choose Udhaar and enter a unique customer name or phone.
3. Record operating costs under Kharcha. Use Wasooli for customer repayments with the same customer identifier.
4. Select a date and Din, Hafta (Monday through Sunday), Mahina or Sab. Inventory and receivables show closing balances. Undo removes the last entry entered.

## Accounting

Net profit = sales including credit sales minus weighted average cost of units sold minus expenses. Buying inventory changes its value and quantity. Collections count toward receipts only. Cash and Online display incoming receipts, not account balances. Figures are shown in PKR rounded to two decimals. Supplier credit, bank integration, tax filing and returns are outside this version.

## Data and privacy

Records stay in localStorage for this browser profile and origin. No login, encryption, cloud sync or automatic backups. Use a trusted device, one tab, and export JSON daily before clearing data or changing URLs. Restore replaces all entries. Keep backups private. Never commit shop data.

## Run and deploy

Open index.html locally or serve this folder with a static web server. Run node test.js for ledger tests. On Vercel import this repository as Other, root directory, no build command. Production branch is main. No secrets needed.
