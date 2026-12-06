-- Added past_due and suspended states to organizations.status for dunning and abuse blocks.
ALTER TABLE organizations
  ADD COLUMN status_reason TEXT,
  ADD COLUMN status_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
