package billing

import "math"

type LineItem struct {
	AmountCents int64
	Taxable     bool
}

type TotalOptions struct {
	EUVATReverseCharge bool
	StoreCreditCents   int64
}

func CalculateTotal(items []LineItem, opts TotalOptions) int64 {
	var subtotal, taxableSubtotal int64
	for _, item := range items {
		subtotal += item.AmountCents
		if item.Taxable {
			taxableSubtotal += item.AmountCents
		}
	}

	vatRate := 0.20
	if opts.EUVATReverseCharge {
		vatRate = 0
	}
	tax := int64(math.Round(float64(taxableSubtotal) * vatRate))
	total := subtotal + tax - opts.StoreCreditCents
	if total < 0 {
		return 0
	}
	return total
}
