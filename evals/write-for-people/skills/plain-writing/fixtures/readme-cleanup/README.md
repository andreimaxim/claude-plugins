# SyncCLI — Effortless Data Velocity for Modern Teams

## The Sync Revolution

SyncCLI isn't just a file sync tool — it's a transformative, battle-tested data synchronization engine built to seamlessly empower engineering teams navigating complex multi-environment landscapes. Think of it like an air-traffic controller for your JSON and CSV artifacts, quietly orchestrating every upload with unwavering precision.

Why struggle with fragile ad-hoc scripts? Why risk silent drift across environments? SyncCLI really matters when reliability carries weight.

## Getting Started at Warp Speed

Install the package and preview a run without writing to the destination bucket:

```bash
npm install -g sync-cli
npx sync-cli --config sync.json --dry-run
```

## Configuration Craftsmanship

Create a `sync.json` file in your project root to leverage our robust batching and retry pipeline:

```json
{
  "sourceDir": "./exports",
  "targetBucket": "s3://acme-exports-prod",
  "batchSize": 500,
  "retryLimit": 3
}
```

- `--config <path>` — Points SyncCLI at your JSON configuration file (defaults to `./sync.json`).
- `--dry-run` — Prints every file that would be uploaded or skipped without modifying `targetBucket`.
- `--concurrency <n>` — Sets the maximum number of parallel uploads (defaults to `4`).

## Under the Hood: Our Reliability Flywheel

SyncCLI hashes each local file with SHA-256 before uploading and skips files whose remote checksum already matches. Failed uploads retry with exponential backoff up to `retryLimit` times; if a file still fails, SyncCLI exits with code `1` and writes the failed file paths to `sync-errors.log`.
