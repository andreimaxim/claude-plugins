import type { OrganizationRepo } from "../domain/organization.ts";

export interface AccessDecision {
  allowed: boolean;
  message?: string;
}

export async function canSignIn(repo: OrganizationRepo, orgId: string): Promise<AccessDecision> {
  const org = await repo.findById(orgId);
  if (!org) {
    return { allowed: false, message: "Organization not found" };
  }

  // Trial, active, and past_due organizations can still sign in so admins can update payment cards.
  if (org.status === "suspended" || org.status === "archived") {
    return {
      allowed: false,
      message: org.statusReason ?? `Organization is ${org.status}`,
    };
  }

  return { allowed: true };
}
