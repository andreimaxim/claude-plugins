// Draft shape — still finalizing what this record actually owns.
export interface WorkflowSnapshot {
  id: string;
  runId: string;
  createdAt: string;
  stageIndex?: number;
  cursor?: string;
  payload?: Record<string, unknown>;
}
