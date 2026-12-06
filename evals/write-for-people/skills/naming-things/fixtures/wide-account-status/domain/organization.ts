export type OrganizationStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended"
  | "archived";

export interface Organization {
  id: string;
  name: string;
  status: OrganizationStatus;
  statusReason: string | null;
  statusUpdatedAt: string;
  archivedAt: string | null;
}

export interface OrganizationRepo {
  findById(orgId: string): Promise<Organization | null>;
  findByStripeCustomerId(customerId: string): Promise<Organization | null>;
  updateStatus(orgId: string, status: OrganizationStatus, reason?: string | null): Promise<void>;
  listByStatus(status: OrganizationStatus): Promise<Organization[]>;
}
