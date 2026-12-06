import type { Organization } from "../domain/organization.ts";

export function shouldGenerateMonthlyInvoice(org: Organization): boolean {
  // Trial workspaces haven't converted yet; archived ones are closed.
  if (org.status === "trial" || org.status === "archived") {
    return false;
  }
  return true;
}
