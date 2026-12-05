using System.Text.Json.Serialization;

namespace OrdersApi.Presenters;

// Public v2 JSON payload consumed by external iOS/Android clients
public sealed record ReceiptResponse(
    [property: JsonPropertyName("id")] string Id,
    [property: JsonPropertyName("usr_id")] string UsrId,
    [property: JsonPropertyName("total_cents")] long TotalCents
);

public static class ReceiptSerializer
{
    public static ReceiptResponse ToResponse(string id, string customerId, long totalCents) =>
        new(id, customerId, totalCents);
}
