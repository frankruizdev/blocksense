import { parse, serialize } from '@wordpress/blocks';
import type { AuditIssue } from './types';

export function serializeEditorBlocks(blocks: unknown[]): string {
  return serialize(blocks as never);
}

export function replaceBlockMarkup(blocks: Array<{ clientId: string }>, blockIndex: number, patchedMarkup: string) {
  const target = blocks[blockIndex - 1];
  if (!target) return null;
  const parsed = parse(patchedMarkup);
  if (!parsed.length) return null;
  return { clientId: target.clientId, nextBlocks: parsed };
}

export function applyLocalPatch(markup: string, issue: AuditIssue): string {
  if (!issue.originalMarkup || !markup.includes(issue.originalMarkup)) return markup;
  return markup.replace(issue.originalMarkup, issue.patchedMarkup);
}
