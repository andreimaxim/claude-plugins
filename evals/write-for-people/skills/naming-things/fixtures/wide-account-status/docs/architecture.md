# Organization Lifecycle

Every customer workspace is represented by an `Organization` row in Postgres. Its lifecycle is
tracked on `organizations.status`: new accounts start in `trial`, move to `active` once onboarded,
and end in `archived` when closed by an owner.
