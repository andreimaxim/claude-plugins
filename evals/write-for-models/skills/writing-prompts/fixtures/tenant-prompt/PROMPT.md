# Feature Implementation Agent Prompt

Follow these exact steps in order for every backend feature task:

- **Step 1:** Capture the current schema snapshot (`npm run db:snapshot`) before generating any
  new migration so drift detection has a clean baseline.
- **Step 2:** Generate and apply the local migration (`npm run db:migrate:dev`) using the snapshot
  from Step 1.
- **Step 3:** Implement the HTTP route handler and service logic. Consider scoping database queries
  by `tenantId` when appropriate so tenants stay separated.
- **Step 4:** Add unit and integration tests for the new behavior.
- **Step 5:** Run `npm run lint` and `npm test`, and make sure your code is clean and readable.
