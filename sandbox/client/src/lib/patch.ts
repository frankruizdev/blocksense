import type { AuditIssue, PatchApplyResponse } from '@shared/types';

export function applyIssuePatches(markup: string, issues: AuditIssue[]): PatchApplyResponse {
  let patchedDocument = markup;
  let appliedCount = 0;

  for (const issue of issues) {
    if (!issue.autoFixable) continue;
    if (!issue.originalMarkup || !patchedDocument.includes(issue.originalMarkup)) continue;
    if (issue.patchedMarkup === issue.originalMarkup) continue;
    patchedDocument = replaceOnce(patchedDocument, issue.originalMarkup, issue.patchedMarkup);
    appliedCount += 1;
  }

  patchedDocument = patchedDocument.replace(/\n{3,}/g, '\n\n').trim() + (patchedDocument.trim() ? '\n' : '');
  return { patchedDocument, appliedCount };
}

export function applyPatchByIds(markup: string, issues: AuditIssue[], issueIds: string[]): PatchApplyResponse {
  const selected = issues.filter((issue) => issueIds.includes(issue.id));
  return applyIssuePatches(markup, selected);
}

function replaceOnce(haystack: string, needle: string, replacement: string): string {
  const index = haystack.indexOf(needle);
  if (index === -1) return haystack;
  return haystack.slice(0, index) + replacement + haystack.slice(index + needle.length);
}
