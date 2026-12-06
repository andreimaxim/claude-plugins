export function handleBillingSummary(req: { query: { orgId?: string } }) {
  return { orgId: req.query.orgId ?? "default", totalCents: 0 };
}
