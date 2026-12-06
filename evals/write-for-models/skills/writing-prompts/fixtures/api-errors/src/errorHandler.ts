export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export function jsonError(status: number, error: string, code?: string): ApiResponse {
  return {
    status,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(code ? { error, code } : { error }),
  };
}
