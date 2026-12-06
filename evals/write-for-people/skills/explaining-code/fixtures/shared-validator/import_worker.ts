import { validateEmail } from "./validator.ts";
import type { UserStore } from "./signup_route.ts";

export async function importCsvBatch(
  store: UserStore,
  rows: Array<{ userId: string; email: string }>,
): Promise<number> {
  let saved = 0;
  for (const row of rows) {
    if (!validateEmail(row.email)) continue;
    await store.saveEmail(row.userId, row.email);
    saved += 1;
  }
  return saved;
}
