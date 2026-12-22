import type { AuditIssue, PatchApplyResponse } from '../../shared/types.js';
import { flattenBlocks, parseBlocks } from './parser.js';

function replaceRange(source: string, start: number, end: number, replacement: string): string {
  return `${source.slice(0, start)}${replacement}${source.slice(end)}`;
}

export function applyIssuePatches(markup: string, issues: AuditIssue[], issueIds: string[]): PatchApplyResponse {
  const selected = new Set(issueIds);
  const applicable = issues.filter((issue) => selected.has(issue.id) && issue.autoFixable);
  if (applicable.length === 0) {
    return { patchedDocument: markup, appliedCount: 0 };
  }

  const blocks = flattenBlocks(parseBlocks(markup));
  const byIndex = new Map(blocks.map((block) => [block.index, block]));
  const usedBlocks = new Set<number>();
  const replacements: Array<{ start: number; end: number; markup: string }> = [];

  const ordered = [...applicable].sort((a, b) => b.blockIndex - a.blockIndex);
  for (const issue of ordered) {
    if (usedBlocks.has(issue.blockIndex)) {
      continue;
    }
    const block = byIndex.get(issue.blockIndex);
    if (!block) {
      continue;
    }
    replacements.push({
      start: block.start,
      end: block.end,
      markup: issue.patchedMarkup,
    });
    usedBlocks.add(issue.blockIndex);
  }

  replacements.sort((a, b) => b.start - a.start);
  let patched = markup;
  for (const replacement of replacements) {
    patched = replaceRange(patched, replacement.start, replacement.end, replacement.markup);
  }

  patched = patched.replace(/\n{3,}/g, '\n\n').trim();
  if (patched.length > 0) {
    patched += '\n';
  }

  return {
    patchedDocument: patched,
    appliedCount: replacements.length,
  };
}

export function applyAllAutoFixes(markup: string, issues: AuditIssue[]): string {
  const ids = issues.filter((issue) => issue.autoFixable).map((issue) => issue.id);
  return applyIssuePatches(markup, issues, ids).patchedDocument;
}
