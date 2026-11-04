// The plan: the numbered, editable course of action the user approves before the run acts. The plan is persisted run
// state on the RunRecord, never held in memory alone, so approval survives a worker restart's record.

export interface PlanStep {
  /** One-based, in order. */
  n: number;
  text: string;
  /** True when the step changes the page (click, type, submit, upload); false for pure reading. */
  mutates: boolean;
}

export type PlanStatus =
  | 'drafting'
  | 'awaiting'
  | 'approved'
  | 'executing'
  | 'completed'
  | 'stopped'
  | 'failed';

export interface PlanRecord {
  steps: PlanStep[];
  status: PlanStatus;
  createdAt: string;
  approvedAt?: string;
  /** The model that drafted the plan; the picker slot (V1 drafts with the run's model). */
  planModelId?: string;
  /** How many drafts this approval cycle has had. */
  attempts: number;
  /** Steps the agent reported it did not follow, from the run's own report. */
  deviations?: string[];
}

/** What the plan card answers with. */
export type PlanAnswer =
  | { kind: 'approve'; steps: Array<{ text: string; mutates: boolean }> }
  | { kind: 'reject'; note: string };
