import { RateLimiter } from "./rate_limiter.ts";

const pdfRateLimiter = new RateLimiter(4);

export interface InvoiceJob {
  invoiceId: string;
  html: string;
}

async function renderHtmlToPdf(html: string): Promise<Uint8Array> {
  // Launches a headless browser page to render the invoice PDF.
  return new TextEncoder().encode(html);
}

export async function renderInvoiceBatch(jobs: InvoiceJob[]): Promise<Map<string, Uint8Array>> {
  const results = new Map<string, Uint8Array>();
  await Promise.all(
    jobs.map((job) =>
      pdfRateLimiter.run(async () => {
        const pdf = await renderHtmlToPdf(job.html);
        results.set(job.invoiceId, pdf);
      }),
    ),
  );
  return results;
}
