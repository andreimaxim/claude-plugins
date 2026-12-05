namespace Shop;

public sealed record OrderResult(bool Ok, string? Reason = null);

public sealed class Checkout(Inventory inventory)
{
    public OrderResult SubmitOrder(string sku, int quantity)
    {
        if (quantity <= 0)
        {
            return new OrderResult(false, "invalid_quantity");
        }

        if (!inventory.ReserveItem(sku, quantity))
        {
            return new OrderResult(false, "out_of_stock");
        }

        return new OrderResult(true);
    }
}
