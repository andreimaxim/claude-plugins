from sync.catalog import CatalogSyncer
from sync.inventory import sync_inventory
from sync.prices import sync_prices


def run_hourly_sync(erp_client, db) -> dict[str, int]:
    """Scheduled every hour to refresh local storefront tables from ERP."""
    catalog_count = CatalogSyncer(erp_client, db).sync_catalog()
    price_count = sync_prices(erp_client, db)
    inventory_count = sync_inventory(erp_client, db)
    return {
        "catalog": catalog_count,
        "prices": price_count,
        "inventory": inventory_count,
    }
