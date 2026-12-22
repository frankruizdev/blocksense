import type { AuditIssue } from '../../shared/types.js';
import type { ParsedBlock } from './parser.js';
import { flattenBlocks } from './parser.js';
import { collectHeadingRules } from './rules/headings.js';
import { collectImageRules, collectLinkRules } from './rules/media.js';
import { collectStructureRules } from './rules/structure.js';

export function runDeterministicRules(markup: string, roots: ParsedBlock[]): AuditIssue[] {
  const blocks = flattenBlocks(roots);
  return [
    ...collectHeadingRules(blocks),
    ...collectImageRules(blocks),
    ...collectLinkRules(blocks),
    ...collectStructureRules(blocks, markup),
  ];
}
