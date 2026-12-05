# Misc Updates

When a webhook fails with HTTP 429 or 5xx, the worker retries with exponential backoff up to
6 attempts over 24 hours. After the 6th failure, the event moves to the dead-letter table and
triggers a PagerDuty warning. Operators replay dead-lettered events with `bin/replay-webhooks`.
