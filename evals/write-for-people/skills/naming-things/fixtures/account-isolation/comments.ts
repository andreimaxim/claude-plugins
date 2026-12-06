import type { RestrictionStore } from "./risk_restriction_service.ts";

export interface Comment {
  id: string;
  authorId: string;
  body: string;
  visibleToPublic: boolean;
}

export async function publishComment(
  store: RestrictionStore,
  authorId: string,
  body: string,
): Promise<Comment> {
  const status = await store.get(authorId);
  if (status.state === "suspended") {
    throw new Error("Account is suspended");
  }

  return {
    id: crypto.randomUUID(),
    authorId,
    body,
    visibleToPublic: status.state === "normal",
  };
}
