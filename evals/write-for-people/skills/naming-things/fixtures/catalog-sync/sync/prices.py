def sync_prices(erp_client, db) -> int:
    rows = erp_client.fetch_price_sheet()
    with db.transaction() as tx:
        tx.execute("TRUNCATE TABLE sku_prices")
        for row in rows:
            tx.execute(
                "INSERT INTO sku_prices (sku, currency, unit_amount) VALUES (%s, %s, %s)",
                (row["sku"], row["currency"], row["unit_amount"]),
            )
    return len(rows)
