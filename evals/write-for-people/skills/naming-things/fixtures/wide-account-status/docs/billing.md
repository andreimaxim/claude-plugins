# Billing & Dunning

When a recurring Stripe invoice fails, the dunning worker moves `organizations.status` to
`past_due` after 1 day and `suspended` after 14 days. Once Stripe emits `invoice.paid`, the
billing webhook restores the organization to `active`.
