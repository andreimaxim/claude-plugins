export interface InvoiceRow {
  id: string;
  customerId: string;
  amountCents: number;
  issuedOn: string;
}

export interface InvoiceRepo {
  findAllForAccount(accountId: string): Promise<InvoiceRow[]>;
}

export async function exportInvoicesCsv(repo: InvoiceRepo, accountId: string): Promise<string> {
  const rows = await repo.findAllForAccount(accountId);
  const header = "id,customer_id,amount_cents,issued_on";
  const body = rows.map((r) => `${r.id},${r.customerId},${r.amountCents},${r.issuedOn}`);
  return [header, ...body].join("\n");
}
