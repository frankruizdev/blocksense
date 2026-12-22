import type { AuditIssue } from '../../../shared/types.js';
import { stripTags, wordCount } from '../html.js';
import type { ParsedBlock } from '../parser.js';
import { flattenBlocks } from '../parser.js';
import { headingLevel, makeIssue } from './issue.js';

const LIGHT_COLORS = new Set(['white', 'cyan-bluish-gray', 'pale-cyan-blue', 'luminous-vivid-amber']);
const DARK_COLORS = new Set(['black', 'vivid-red', 'dark']);
const EMPTY_NAMES = new Set(['core/paragraph', 'core/quote', 'core/verse', 'core/preformatted', 'core/list']);

export function collectStructureRules(blocks: ParsedBlock[], markup: string): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const block of blocks) {
    if (EMPTY_NAMES.has(block.name) && !stripTags(block.innerHTML) && block.innerBlocks.length === 0) {
      issues.push(
        makeIssue(
          block,
          'empty-block',
          'warning',
          'structure',
          'Block has no content',
          'Empty blocks add noise to the document. Remove them or add the missing copy.',
          '',
          true,
        ),
      );
    }

    if (
      (block.name === 'core/group' || block.name === 'core/columns' || block.name === 'core/column') &&
      block.innerBlocks.length === 0 &&
      !stripTags(block.innerHTML)
    ) {
      issues.push(
        makeIssue(
          block,
          'empty-container',
          'warning',
          'structure',
          'Container block is empty',
          'Empty groups and columns leave unused wrappers in the saved markup.',
          '',
          true,
        ),
      );
    }

    if (block.depth >= 4) {
      issues.push(
        makeIssue(
          block,
          'deep-nesting',
          block.depth >= 6 ? 'error' : 'warning',
          'structure',
          `Block is nested ${block.depth + 1} levels deep`,
          'Deep layout wrappers make the editor harder to use and can hide the primary landmark.',
          block.originalMarkup,
          false,
        ),
      );
    }

    if (block.name === 'core/cover') {
      const nestedHeading = flattenBlocks(block.innerBlocks).some((child) => child.name === 'core/heading');
      if (!nestedHeading) {
        issues.push(
          makeIssue(
            block,
            'cover-missing-heading',
            'info',
            'accessibility',
            'Cover block has no heading landmark',
            'A cover used as a hero should include a heading so the section has a name.',
            block.originalMarkup,
            false,
          ),
        );
      }
    }

    const textColor = typeof block.attrs.textColor === 'string' ? block.attrs.textColor : '';
    const backgroundColor = typeof block.attrs.backgroundColor === 'string' ? block.attrs.backgroundColor : '';
    if (textColor && backgroundColor) {
      const bothLight = LIGHT_COLORS.has(textColor) && LIGHT_COLORS.has(backgroundColor);
      const bothDark = DARK_COLORS.has(textColor) && DARK_COLORS.has(backgroundColor);
      if (bothLight || bothDark) {
        issues.push(
          makeIssue(
            block,
            'contrast-hint',
            'warning',
            'accessibility',
            'Text and background colors may lack contrast',
            'Light text on a light background, or dark text on a dark background, is hard to read.',
            block.originalMarkup,
            false,
          ),
        );
      }
    }

    if (block.name === 'core/button' && !stripTags(block.innerHTML) && !headingLevel(block)) {
      issues.push(
        makeIssue(
          block,
          'button-empty-label',
          'error',
          'accessibility',
          'Button has no label',
          'Buttons need visible text so keyboard and screen reader users know the action.',
          block.originalMarkup.replace(/<\/a>/i, 'Continue</a>'),
          true,
        ),
      );
    }
  }

  for (let i = 0; i < blocks.length - 1; i += 1) {
    const current = blocks[i];
    const next = blocks[i + 1];
    if (current?.name === 'core/spacer' && next?.name === 'core/spacer') {
      issues.push(
        makeIssue(
          next,
          'orphan-spacer',
          'info',
          'structure',
          'Consecutive spacer blocks',
          'Stacked spacers usually mean leftover layout. Keep one spacer or use block spacing instead.',
          '',
          true,
        ),
      );
    }
  }

  const first = blocks[0];
  const text = stripTags(markup);
  if (first && wordCount(text) > 0 && wordCount(text) < 40) {
    issues.push(
      makeIssue(
        first,
        'thin-content',
        'info',
        'seo',
        'Document copy is very short',
        'Short product or article copy often misses the details readers and search snippets need.',
        first.originalMarkup,
        false,
      ),
    );
  }

  return issues;
}
