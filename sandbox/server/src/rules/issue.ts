import type { AuditIssue, IssueCategory, IssueSeverity } from '../../../shared/types.js';
import { headingLevelFromHtml, stripTags } from '../html.js';
import type { ParsedBlock } from '../parser.js';

export function makeIssue(
  block: ParsedBlock,
  rule: string,
  severity: IssueSeverity,
  category: IssueCategory,
  title: string,
  explanation: string,
  patchedMarkup: string,
  autoFixable: boolean,
  suffix = '',
): AuditIssue {
  return {
    id: `${rule}-${block.index}${suffix}`,
    blockIndex: block.index,
    blockName: block.name,
    severity,
    category,
    rule,
    title,
    explanation,
    originalMarkup: block.originalMarkup,
    patchedMarkup,
    autoFixable,
    source: 'deterministic',
  };
}

export function headingLevel(block: ParsedBlock): number | null {
  if (block.name !== 'core/heading' && block.name !== 'core/post-title') {
    return headingLevelFromHtml(block.innerHTML);
  }
  const attrLevel = block.attrs.level;
  if (typeof attrLevel === 'number' && attrLevel >= 1 && attrLevel <= 6) {
    return attrLevel;
  }
  return headingLevelFromHtml(block.innerHTML) ?? 2;
}

export function nearbyAlt(blocks: ParsedBlock[], block: ParsedBlock): string {
  const heading = [...blocks]
    .reverse()
    .find((candidate) => candidate.index < block.index && headingLevel(candidate));
  const headingText = heading ? stripTags(heading.innerHTML) : '';
  if (headingText) {
    return headingText;
  }
  return 'Descriptive product or article image';
}
