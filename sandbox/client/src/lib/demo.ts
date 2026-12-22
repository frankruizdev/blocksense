import type { AuditIssue, AuditResponse } from '@shared/types';
import { applyIssuePatches } from './patch';
import { runStage1 } from './rules';
import { summarize } from './score';

const STAGE2_TITLES: Record<string, string> = {
  'missing-alt': 'Add descriptive alt text to image',
  'weak-alt': 'Replace low-signal image alt text',
  'heading-skip': 'Fix heading level skip',
  'empty-block': 'Remove empty block',
  'multiple-h1': 'Demote extra H1 heading',
};

export function buildDemoPatches(stage1: AuditIssue[]): AuditIssue[] {
  return stage1
    .filter((issue) => issue.autoFixable && STAGE2_TITLES[issue.rule])
    .map((issue) => ({
      ...issue,
      id: `demo-${issue.id}`,
      title: STAGE2_TITLES[issue.rule] ?? issue.title,
      source: 'claude-haiku' as const,
    }));
}

export function runDemoAudit(markup: string): AuditResponse {
  const stage1 = runStage1(markup);
  const patches = buildDemoPatches(stage1.issues);
  const issues = [...stage1.issues, ...patches];
  const patched = applyIssuePatches(markup, patches.filter((issue) => issue.severity === 'error' || issue.autoFixable));
  return {
    summary: summarize(stage1.issues, stage1.blockCount, 'demo'),
    issues,
    patchedDocument: patched.patchedDocument,
  };
}

export function isAuditResponse(value: unknown): value is AuditResponse {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  if (!record.summary || typeof record.summary !== 'object') return false;
  if (!Array.isArray(record.issues) || typeof record.patchedDocument !== 'string') return false;
  const summary = record.summary as Record<string, unknown>;
  return typeof summary.score === 'number'
    && typeof summary.blockCount === 'number'
    && typeof summary.errorCount === 'number'
    && typeof summary.warningCount === 'number'
    && typeof summary.infoCount === 'number';
}
