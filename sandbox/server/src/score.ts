import type { AuditIssue } from '../../shared/types.js';

export function scoreIssues(issues: AuditIssue[]): number {
  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'error') {
      score -= 12;
    } else if (issue.severity === 'warning') {
      score -= 6;
    } else {
      score -= 2;
    }
  }
  return Math.max(0, Math.min(100, score));
}
