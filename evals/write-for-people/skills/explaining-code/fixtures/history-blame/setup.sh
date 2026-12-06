#!/bin/sh
set -eu
git init -q -b main
git config user.name "Alice Dev"
git config user.email "alice@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > rate_guard.py <<'PY'
import time

def send_payout(http_client, payload):
    max_retries = 1
    for attempt in range(max_retries + 1):
        time.sleep(0.25)
        resp = http_client.post("/payouts", json=payload)
        if resp.status_code < 500:
            return resp
    return resp
PY
git add rate_guard.py
git commit -q -m "Throttle payout calls and cap retries at 1 (INC-412)

Partner gateway drops connections above 4 req/s and charges duplicate
settlement fees when timed-out payouts are retried blindly without
provider-side idempotency keys."

git mv rate_guard.py gateway_client.py
git commit -q -m "chore: rename rate_guard.py to gateway_client.py"

cat > gateway_client.py <<'PY'
import time

SLEEP_SECONDS = 0.25
MAX_RETRIES = 1


def send_payout(http_client, payload):
    for _attempt in range(MAX_RETRIES + 1):
        time.sleep(SLEEP_SECONDS)
        resp = http_client.post("/payouts", json=payload)
        if resp.status_code < 500:
            return resp
    return resp
PY
git add gateway_client.py
git commit -q -m "refactor: extract rate-limit constants in gateway_client.py"
