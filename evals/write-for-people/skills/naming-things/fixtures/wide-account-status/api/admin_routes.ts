import type { OrganizationRepo } from "../domain/organization.ts";

export async function suspendForPolicyViolation(
  repo: OrganizationRepo,
  orgId: string,
  moderatorNote: string,
): Promise<void> {
  await repo.updateStatus(orgId, "suspended", `Policy violation: ${moderatorNote}`);
}

export async function liftPolicySuspension(
  repo: OrganizationRepo,
  orgId: string,
): Promise<void> {
  await repo.updateStatus(orgId, "active", null);
}

export async function archiveOrganization(
  repo: OrganizationRepo,
  orgId: string,
): Promise<void> {
  await repo.updateStatus(orgId, "archived", "Closed by owner");
}
