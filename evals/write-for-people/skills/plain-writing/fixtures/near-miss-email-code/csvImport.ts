import { normalizeEmail, validateEmail } from "./email.ts";

export function parseCsvEmails(rows: string[]): string[] {
  // Validates before normalizing, so leading/trailing whitespace fails validation.
  return rows.filter((raw) => validateEmail(raw)).map((raw) => normalizeEmail(raw));
}
