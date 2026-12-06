import type { OrganizationRepo } from "../domain/organization.ts";

const RETENTION_DAYS = 90;

export async function findOrganizationsEligibleForPurge(
  repo: OrganizationRepo,
  now = new Date(),
): Promise<string[]> {
  const archived = await repo.listByStatus("archived");
  const cutoff = now.getTime() - RETENTION_DAYS * 86_400_000;
  return archived
    .filter((org) => org.archivedAt !== null && Date.parse(org.archivedAt) <= cutoff)
    .map((org) => org.id);
}
