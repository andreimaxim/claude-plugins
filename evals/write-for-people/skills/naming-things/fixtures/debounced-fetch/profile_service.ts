import { debouncedFetch } from "./client.ts";

export interface UserProfile {
  id: string;
  name: string;
  avatarUrl: string;
  plan: string;
}

async function fetchUserFromApi(userId: string): Promise<UserProfile> {
  const res = await fetch(`/api/users/${encodeURIComponent(userId)}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch user ${userId}: ${res.status}`);
  }
  return (await res.json()) as UserProfile;
}

export async function getProfileHeader(userId: string): Promise<{ name: string; avatarUrl: string }> {
  const profile = await debouncedFetch(`user:${userId}`, () => fetchUserFromApi(userId));
  return { name: profile.name, avatarUrl: profile.avatarUrl };
}

export async function getAccountSidebar(userId: string): Promise<{ plan: string }> {
  const profile = await debouncedFetch(`user:${userId}`, () => fetchUserFromApi(userId));
  return { plan: profile.plan };
}
