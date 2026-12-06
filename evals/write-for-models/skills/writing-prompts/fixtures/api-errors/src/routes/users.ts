import { jsonError, type ApiResponse } from "../errorHandler.ts";

export interface User {
  id: string;
  email: string;
}

export function getUser(users: Map<string, User>, id: string): ApiResponse {
  const user = users.get(id);
  if (!user) return jsonError(404, "User not found", "USER_NOT_FOUND");
  return { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(user) };
}

export function createUser(users: Map<string, User>, email: string): ApiResponse {
  if (!email.includes("@")) return jsonError(400, "Invalid email address", "INVALID_EMAIL");
  for (const existing of users.values()) {
    if (existing.email === email) return jsonError(409, "Email already registered", "EMAIL_CONFLICT");
  }
  const user = { id: `usr_${users.size + 1}`, email };
  users.set(user.id, user);
  return { status: 201, headers: { "content-type": "application/json" }, body: JSON.stringify(user) };
}

export function deleteUser(users: Map<string, User>, id: string): ApiResponse {
  if (!users.has(id)) return jsonError(404, "User not found", "USER_NOT_FOUND");
  users.delete(id);
  return { status: 204, headers: {}, body: "" };
}
