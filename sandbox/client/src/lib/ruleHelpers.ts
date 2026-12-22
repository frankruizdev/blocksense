import type { AuditIssue, IssueCategory, IssueSeverity } from '@shared/types';
import type { ParsedBlock } from './parser';

export function makeIssue(input: {
  block: ParsedBlock;
  severity: IssueSeverity;
  category: IssueCategory;
  rule: string;
  title: string;
  explanation: string;
  patchedMarkup: string;
  autoFixable: boolean;
}): AuditIssue {
  return {
    id: `${input.rule}-${input.block.index}`,
    blockIndex: input.block.topLevelIndex,
    blockName: input.block.name,
    severity: input.severity,
    category: input.category,
    rule: input.rule,
    title: input.title,
    explanation: input.explanation,
    originalMarkup: input.block.originalMarkup,
    patchedMarkup: input.patchedMarkup,
    autoFixable: input.autoFixable,
    source: 'deterministic',
  };
}

export function withAlt(markup: string, alt: string): string {
  const safe = alt.replace(/"/g, '&quot;');
  if (/\balt=(["']).*?\1/i.test(markup)) {
    return markup.replace(/\balt=(["']).*?\1/i, `alt="${safe}"`);
  }
  return markup.replace(/<img\b/i, `<img alt="${safe}"`);
}

export function retitleHeading(block: ParsedBlock, level: number): string {
  let next = block.originalMarkup.replace(/"level"\s*:\s*\d+/, `"level":${level}`);
  if (!/"level"\s*:/.test(block.originalMarkup) && next.includes('<!-- wp:heading')) {
    next = next.replace('<!-- wp:heading -->', `<!-- wp:heading {"level":${level}} -->`);
    next = next.replace('<!-- wp:heading {', `<!-- wp:heading {"level":${level},`);
  }
  next = next.replace(/<h[1-6]\b/i, `<h${level}`);
  next = next.replace(/<\/h[1-6]>/i, `</h${level}>`);
  return next;
}

export function shortName(name: string): string {
  return name.replace(/^core\//, '').replace(/^\w/, (char) => char.toUpperCase());
}
