import type { OrganizationRepo } from "../domain/organization.ts";

export interface OverdueInvoice {
  orgId: string;
  daysPastDue: number;
}

export async function runDunningSweep(
  repo: OrganizationRepo,
  overdueInvoices: OverdueInvoice[],
): Promise<void> {
  for (const inv of overdueInvoices) {
    if (inv.daysPastDue >= 14) {
      await repo.updateStatus(inv.orgId, "suspended", "Unpaid invoice 14+ days overdue");
    } else if (inv.daysPastDue >= 1) {
      await repo.updateStatus(inv.orgId, "past_due", "Invoice payment failed");
    }
  }
}
