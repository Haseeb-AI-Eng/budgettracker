# MadinaTraders | Budget Tracker

A Roman Urdu shop ledger for Pakistani retailers. Plain HTML, CSS and JavaScript. No server or packages required.

## Selling

Enter the client or customer name, product, quantity, selling price and cost per unit. A client name is required and is shown alongside each sale in the sales ledger. Select the delivery and payment statuses independently for each order; both must be chosen. An unpaid order is counted in the customer's outstanding loan only after delivery, while a paid order can remain undelivered. Delivered unpaid orders add to that customer's loan balance from the delivery date. Older orders without delivery details are treated as delivered on their sale date. The Customers directory opens a separate customer page with order history, total paid, and outstanding loan. Select Cash or Online as the payment method. New sales do not need a stock entry. Older inventory and expense records remain in backups and historical calculations. Older credit sales retain their original accrual accounting.

## Cloud and mobile

One shared password, one shop. The server uses pg with Neon and a 24-hour signed HttpOnly session. Set DATABASE_URL and DUKAAN_PASSWORD as sensitive Vercel production variables. Use a random password and rotate it to invalidate sessions. First login creates dukaan_ledger_v1. Never commit secrets or backups.

The app checks for updates every 30 seconds while visible. Concurrent changes are rejected. Reload before retrying. The ledger is a versioned JSON snapshot for small shops. Every save sends the whole ledger. Use regular backups and migrate to individual transaction rows before approaching server request size limits.

On the original device, sign in and import browser entries into an empty ledger before adding new records. The local copy remains on that device. Restore replaces the entire shared ledger. Keep exported files private.

## Development

Run npm ci and npm test. Use vercel dev with separate development credentials and a test database. Deploy the repository root on Vercel as Other, with no build command. Mobile layouts stack report fields and support decimal input.

Transactions show weekday, date and Pakistan time. The time defaults to the current Pakistan time and can be adjusted before saving. Older entries without a time show the weekday and date only. Same-day costing follows entry order.

Common product names suggest a unit. Check or change it on the first entry, then use the same product name to reuse that unit. For unknown products select a unit once. Older records show suggested labels until a unit is saved. No quantities or prices are converted. Use distinct names for distinct packaging.

Payment status is current even in older reports. Done records the outstanding sale amount on the day of collection. Pending reopens that amount. Separate customer recoveries apply to oldest outstanding sales first. Reverse a separate collection on its own row. 

## Daily PDF
Choose the Daily report date and press Download PDF. Reports use the latest saved records, independent of search filters. Payment status is calculated at day end using recorded payment dates. Later edits or reversals can change past reports. Outstanding loans include delivered orders from previous dates. Run npm run pdf after changing report.mjs.
## MadinaTraders customer accounts
Open #customers for the searchable directory. Each new customer receives an ID. Use the ID to distinguish customers with identical names. Legacy entries with the same name and no ID cannot automatically be separated reliably. Profiles show payments, unpaid undelivered orders, delivered loans and the combined unpaid balance.

Use Add item for additional products or separate prices for one product. An order has one customer, delivery state and payment state. Line quantities, prices and costs are stored separately. Edit the order to update any line.


## Store inventory

Open #stores and select one of the three stores. Rename each as needed. Record current opening balances once per product per store, then use Restock for later deliveries. Quantities are added, never replaced. Use the same product name and unit throughout. Stock additions do not count as sales or expenses.

Select Send from for new orders. A single store supplies all lines in an order. Pending delivery reserves stock. Delivered orders reduce on-hand units, regardless of payment. Available = on hand minus reserved. Edits, cancellations and delivery changes recalculate inventory. Insufficient stock is blocked. Historical orders without a store do not affect opening balances. Inventory is a current snapshot, not a historical stock statement.
