import { normalizeEmail, validateEmail } from "./validator.ts";

export interface UserStore {
  saveEmail(userId: string, email: string): Promise<void>;
}

export async function handleSignup(store: UserStore, userId: string, rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!validateEmail(email)) {
    throw new Error("Invalid email");
  }
  await store.saveEmail(userId, email);
}
