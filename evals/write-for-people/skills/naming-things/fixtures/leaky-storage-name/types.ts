export interface Benchmark {
  id: string;
  label: string;
  model: string;
  status: "running" | "complete";
}

export interface Sample {
  caseId: string;
  output: string;
  passed: boolean;
}
