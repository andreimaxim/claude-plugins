package billing

import "time"

type InvoiceRow struct {
	ID              string     `db:"id"`
	AccountID       string     `db:"account_id"`
	CreatedAt       time.Time  `db:"created_at"`       // DB insert time
	UpdatedAt       time.Time  `db:"updated_at"`       // DB row update time
	Date            string     `db:"date"`             // YYYY-MM-DD printed on the PDF invoice
	ExpiryTimestamp string     `db:"expiry_timestamp"` // YYYY-MM-DD payment due date
	Sent            *time.Time `db:"sent"`             // UTC timestamp when email was dispatched
	PaidDate        *time.Time `db:"paid_date"`        // UTC timestamp when payment settled
}
