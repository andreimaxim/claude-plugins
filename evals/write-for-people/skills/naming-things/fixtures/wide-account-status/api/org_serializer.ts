import type { Organization } from "../domain/organization.ts";

export interface PublicOrgV1 {
  id: string;
  name: string;
  status: string;
}

// Public v1 REST API consumed by customer integrations and partner dashboards.
export function serializeOrgV1(org: Organization): PublicOrgV1 {
  return {
    id: org.id,
    name: org.name,
    status: org.status,
  };
}
