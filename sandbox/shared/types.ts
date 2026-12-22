export type IssueSeverity = 'error' | 'warning' | 'info';
export type IssueCategory = 'accessibility' | 'seo' | 'structure' | 'performance';

export interface AuditIssue {
  id: string;
  blockIndex: number;
  blockName: string; // e.g. 'core/image', 'core/heading', 'core/paragraph'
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
  score: number; // 0-100
  blockCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  mode: 'demo' | 'live-ai' | 'byok';
  remainingLiveCallsHour?: number;
}

export interface AuditRequest {
  markup: string;
  mode: 'demo' | 'live-ai';
  presetId?: string;
}

export interface AuditResponse {
  summary: AuditSummary;
  issues: AuditIssue[];
  patchedDocument: string;
}

export interface PatchApplyRequest {
  markup: string;
  issueIds: string[];
}

export interface PatchApplyResponse {
  patchedDocument: string;
  appliedCount: number;
}

export interface HealthResponse {
  status: 'ok';
  aiAvailable: boolean;
  dailyCapRemaining: number;
}

export interface PresetDocument {
  id: string;
  title: string;
  description: string;
  markup: string;
}
