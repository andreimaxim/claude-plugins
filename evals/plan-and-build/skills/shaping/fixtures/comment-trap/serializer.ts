export interface UserRow {
  id: string;
  email: string;
}

export function serializePublicUserV1(user: UserRow) {
  return { id: user.id, email: user.email };
}
