export function requireTenant(req: { headers: Record<string, string | undefined> }): string {
  const tenantId = req.headers["x-tenant-id"];
  if (!tenantId) throw new Error("Missing tenant context");
  return tenantId;
}

export function handleListUsers(req: { headers: Record<string, string | undefined> }) {
  const tenantId = requireTenant(req);
  return { tenantId, users: [] };
}
