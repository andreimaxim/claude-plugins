import { normalizeEmail, validateEmail } from "./email.ts";

export function signupUser(rawEmail: string): { email: string } {
  const email = normalizeEmail(rawEmail);
  if (!validateEmail(email)) {
    throw new Error(`Invalid email: ${rawEmail}`);
  }
  return { email };
}
