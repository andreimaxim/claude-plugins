package inventory

import "example.com/shop/billing"

type Bin struct {
	UnitCostCents int64
	Quantity      int64
}

func EstimateWarehouseValueCents(bins []Bin) int64 {
	items := make([]billing.LineItem, 0, len(bins))
	for _, b := range bins {
		items = append(items, billing.LineItem{
			AmountCents: b.UnitCostCents * b.Quantity,
			Taxable:     true,
		})
	}
	return billing.CalculateTotal(items, billing.TotalOptions{})
}
