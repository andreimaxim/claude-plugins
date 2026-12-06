# Ticket: CSV Export for Large Accounts

## Description
Enterprise customers with 200k+ invoice rows time out when downloading `GET /api/exports/invoices.csv` because `exportInvoicesCsv` loads every row into memory before building the CSV string.

## Comments

**Comment 1 (Product - Maya):**
We need exports to work reliably for 500k rows without timing out the web worker.

**Comment 2 (Support / Ops - Dan):**
Heads up: three enterprise accounting integrations poll `GET /api/exports/invoices.csv` with a plain HTTP GET and parse the response body directly as CSV. Also, one customer tried exporting 2 million rows last week and saturated our read replica.
