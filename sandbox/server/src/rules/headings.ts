import type { AuditIssue } from '../../../shared/types.js';
import { headingLevelFromHtml, replaceHeadingLevel, stripTags } from '../html.js';
import type { ParsedBlock } from '../parser.js';
import { headingLevel, makeIssue } from './issue.js';

export function collectHeadingRules(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headings = blocks.filter((block) => block.name === 'core/heading' || headingLevelFromHtml(block.innerHTML));
  let previous = 0;
  const seen = new Map<string, ParsedBlock>();
  let h1Count = 0;

  for (const block of headings) {
    const level = headingLevel(block);
    if (!level) {
      continue;
    }
    const text = stripTags(block.innerHTML);
    if (!text) {
      issues.push(
        makeIssue(
          block,
          'empty-heading',
          'error',
          'accessibility',
          'Heading has no text',
          'Empty headings announce a section that does not exist. Add a short label or remove the block.',
          block.originalMarkup.replace(/<h[1-6][^>]*>\s*<\/h[1-6]>/i, `<h${level}>Section title</h${level}>`),
          true,
        ),
      );
    }

    if (level === 1) {
      h1Count += 1;
      if (h1Count > 1) {
        issues.push(
          makeIssue(
            block,
            'multiple-h1',
            'warning',
            'seo',
            'Document has more than one H1',
            'Keep a single H1 for the page title and use H2 for later sections.',
            replaceHeadingLevel(block.originalMarkup, 1, 2),
            true,
          ),
        );
      }
    }

    if (previous > 0 && level > previous + 1) {
      const nextLevel = previous + 1;
      issues.push(
        makeIssue(
          block,
          'heading-skip',
          'error',
          'seo',
          `Heading skips from H${previous} to H${level}`,
          'Heading levels should step down one at a time so the outline stays readable.',
          replaceHeadingLevel(block.originalMarkup, level, nextLevel),
          true,
        ),
      );
    }
    previous = level;

    const key = text.toLowerCase();
    if (key) {
      if (seen.has(key)) {
        issues.push(
          makeIssue(
            block,
            'duplicate-heading',
            'warning',
            'seo',
            'Heading text is repeated',
            'Repeated headings make the outline and search snippets less specific.',
            block.originalMarkup,
            false,
          ),
        );
      } else {
        seen.set(key, block);
      }
    }
  }

  if (headings.length > 0 && h1Count === 0) {
    const first = headings[0];
    if (first) {
      issues.push(
        makeIssue(
          first,
          'missing-h1',
          'warning',
          'seo',
          'Document is missing an H1',
          'Start the document with one H1 that names the page or product.',
          replaceHeadingLevel(first.originalMarkup, headingLevel(first) ?? 2, 1),
          true,
        ),
      );
    }
  }

  return issues;
}
