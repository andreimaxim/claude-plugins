CREATE TABLE invoices (
  id UUID PRIMARY KEY,
  account_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  date DATE NOT NULL,
  expiry_timestamp DATE NOT NULL,
  sent TIMESTAMPTZ,
  paid_date TIMESTAMPTZ
);
