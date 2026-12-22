import type { AuditIssue, AuditSummary } from '@shared/types';

export function summarize(
  issues: AuditIssue[],
  blockCount: number,
  mode: AuditSummary['mode'],
  remainingLiveCallsHour?: number,
): AuditSummary {
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
  const infoCount = issues.filter((issue) => issue.severity === 'info').length;
  const raw = 100 - errorCount * 18 - warningCount * 8 - infoCount * 3;
  const summary: AuditSummary = {
    score: Math.max(0, Math.min(100, raw)),
    blockCount,
    errorCount,
    warningCount,
    infoCount,
    mode,
  };
  if (typeof remainingLiveCallsHour === 'number') {
    summary.remainingLiveCallsHour = remainingLiveCallsHour;
  }
  return summary;
}

export function passedCount(checks: { passed: boolean }[]): number {
  return checks.filter((check) => check.passed).length;
}
