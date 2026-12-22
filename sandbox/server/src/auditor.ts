import type { AuditIssue, AuditRequest, AuditResponse, AuditSummary } from '../../shared/types.js';
import { getPreset } from '../../shared/presets.js';
import { buildDemoAiIssues } from './demo-patches.js';
import { flattenBlocks, parseBlocks } from './parser.js';
import { applyAllAutoFixes } from './patcher.js';
import { runDeterministicRules } from './rules.js';
import { scoreIssues } from './score.js';

export const MAX_MARKUP_BYTES = 25 * 1024;

export function markupByteLength(markup: string): number {
  return Buffer.byteLength(markup, 'utf8');
}

export function auditDeterministic(markup: string): { issues: AuditIssue[]; blockCount: number } {
  const roots = parseBlocks(markup);
  const issues = runDeterministicRules(markup, roots);
  return {
    issues,
    blockCount: flattenBlocks(roots).length,
  };
}

function summarize(
  issues: AuditIssue[],
  blockCount: number,
  mode: AuditSummary['mode'],
  remainingLiveCallsHour?: number,
): AuditSummary {
  return {
    score: scoreIssues(issues),
    blockCount,
    errorCount: issues.filter((issue) => issue.severity === 'error').length,
    warningCount: issues.filter((issue) => issue.severity === 'warning').length,
    infoCount: issues.filter((issue) => issue.severity === 'info').length,
    mode,
    ...(remainingLiveCallsHour === undefined ? {} : { remainingLiveCallsHour }),
  };
}

export function buildAuditResponse(
  request: AuditRequest,
  extraIssues: AuditIssue[],
  mode: AuditSummary['mode'],
  remainingLiveCallsHour?: number,
): AuditResponse {
  const { issues: deterministic, blockCount } = auditDeterministic(request.markup);
  const issues = [...deterministic, ...extraIssues];
  return {
    summary: summarize(issues, blockCount, mode, remainingLiveCallsHour),
    issues,
    patchedDocument: applyAllAutoFixes(request.markup, issues),
  };
}

export function demoAudit(request: AuditRequest): AuditResponse {
  const preset = request.presetId ? getPreset(request.presetId) : undefined;
  const markupMatchesPreset = Boolean(preset && preset.markup.trim() === request.markup.trim());
  const demoIssues = markupMatchesPreset ? buildDemoAiIssues(request.presetId, request.markup) : [];
  return buildAuditResponse(request, demoIssues, 'demo');
}
