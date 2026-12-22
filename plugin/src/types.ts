export type IssueSeverity = 'error' | 'warning' | 'info';
export type IssueCategory = 'accessibility' | 'seo' | 'structure' | 'performance';

export interface AuditIssue {
  id: string;
  blockIndex: number;
  blockName: string;
  severity: IssueSeverity;
  category: IssueCategory;
  rule: string;
  title: string;
  explanation: string;
  originalMarkup: string;
  patchedMarkup: string;
  autoFixable: boolean;
  source: 'deterministic' | 'claude-haiku';
}

export interface AuditSummary {
  score: number;
  blockCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  mode: 'demo' | 'live-ai' | 'byok';
  remainingLiveCallsHour?: number;
}

export interface AuditResponse {
  summary: AuditSummary;
  issues: AuditIssue[];
  patchedDocument: string;
}

export interface PatchApplyResponse {
  patchedDocument: string;
  appliedCount: number;
}
