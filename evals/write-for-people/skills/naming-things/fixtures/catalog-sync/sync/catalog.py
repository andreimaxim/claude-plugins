from dataclasses import dataclass


@dataclass
class ErpProduct:
    sku: str
    title: str
    category: str


class CatalogSyncer:
    def __init__(self, erp_client, db):
        self.erp_client = erp_client
        self.db = db

    def sync_catalog(self) -> int:
        products: list[ErpProduct] = self.erp_client.fetch_catalog_export()
        active_skus = [p.sku for p in products]

        with self.db.transaction() as tx:
            for product in products:
                tx.execute(
                    """
                    INSERT INTO catalog_items (sku, title, category, updated_at)
                    VALUES (%s, %s, %s, NOW())
                    ON CONFLICT (sku) DO UPDATE
                    SET title = EXCLUDED.title,
                        category = EXCLUDED.category,
                        updated_at = NOW()
                    """,
                    (product.sku, product.title, product.category),
                )
            tx.execute(
                "DELETE FROM catalog_items WHERE NOT (sku = ANY(%s))",
                (active_skus,),
            )

        return len(products)
