def sync_inventory(erp_client, db) -> int:
    counts = erp_client.fetch_warehouse_counts()
    with db.transaction() as tx:
        for sku, available in counts.items():
            tx.execute(
                """
                INSERT INTO inventory_levels (sku, available, updated_at)
                VALUES (%s, %s, NOW())
                ON CONFLICT (sku) DO UPDATE
                SET available = EXCLUDED.available,
                    updated_at = NOW()
                """,
                (sku, available),
            )
    return len(counts)
