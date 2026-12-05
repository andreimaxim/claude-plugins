namespace Shop;

public sealed class Inventory
{
    private readonly Dictionary<string, int> _stock = new() { ["sku-1"] = 10 };

    public bool ReserveItem(string sku, int quantity)
    {
        if (!_stock.TryGetValue(sku, out var available) || available < quantity)
        {
            return false;
        }

        _stock[sku] = available - quantity;
        return true;
    }
}
