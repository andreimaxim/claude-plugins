# API Conventions

All tenant-scoped HTTP endpoints authenticate tenant context through `requireTenant(req)` using the
`x-tenant-id` request header rather than unverified query parameters.
