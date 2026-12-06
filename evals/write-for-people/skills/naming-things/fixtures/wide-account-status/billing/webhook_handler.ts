import type { OrganizationRepo } from "../domain/organization.ts";

export interface StripeInvoicePaidEvent {
  type: "invoice.paid";
  customerId: string;
}

export async function handleBillingWebhook(
  repo: OrganizationRepo,
  event: StripeInvoicePaidEvent,
): Promise<void> {
  const org = await repo.findByStripeCustomerId(event.customerId);
  if (!org) return;

  if (org.status === "past_due" || org.status === "suspended") {
    await repo.updateStatus(org.id, "active", null);
  }
}
