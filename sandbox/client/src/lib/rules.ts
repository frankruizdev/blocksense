import type { AuditIssue } from '@shared/types';
import {
  figcaptionText,
  flattenBlocks,
  headingLevel,
  imageAlt,
  nestingDepth,
  parseBlocks,
  textContent,
  type ParsedBlock,
} from './parser';
import { makeIssue as issue, retitleHeading, shortName, withAlt } from './ruleHelpers';

export interface RuleCheck {
  id: string;
  label: string;
  passed: boolean;
}

export interface Stage1Result {
  issues: AuditIssue[];
  checks: RuleCheck[];
  blockCount: number;
}

const WEAK_ALT = /^(image|img|photo|picture|graphic|screenshot|untitled|pattern-grid(\.svg)?)$/i;

export function runStage1(markup: string): Stage1Result {
  const roots = parseBlocks(markup);
  const blocks = flattenBlocks(roots);
  const issues: AuditIssue[] = [];

  issues.push(...checkAltText(blocks));
  issues.push(...checkHeadings(blocks));
  issues.push(...checkEmptyBlocks(blocks));
  issues.push(...checkNesting(roots));
  issues.push(...checkLandmarksAndContrast(roots, blocks));
  issues.push(...checkSeoAndReadability(blocks));

  const checks: RuleCheck[] = [
    { id: 'h1-title', label: 'H1 title', passed: !issues.some((issue) => issue.rule === 'missing-h1' || issue.rule === 'multiple-h1') },
    { id: 'readability', label: 'readability', passed: !issues.some((issue) => issue.rule === 'readability' || issue.rule === 'thin-content') },
    { id: 'contrast-landmarks', label: 'contrast/landmarks', passed: !issues.some((issue) => issue.rule === 'missing-landmark' || issue.rule === 'contrast-hint') },
    { id: 'alt-text', label: 'image alt text', passed: !issues.some((issue) => issue.rule === 'missing-alt' || issue.rule === 'weak-alt') },
    { id: 'headings', label: 'heading hierarchy', passed: !issues.some((issue) => issue.rule === 'heading-skip' || issue.rule === 'duplicate-heading') },
    { id: 'empty-blocks', label: 'empty blocks', passed: !issues.some((issue) => issue.rule === 'empty-block') },
    { id: 'nesting', label: 'nesting depth', passed: !issues.some((issue) => issue.rule === 'deep-nesting') },
  ];

  return { issues, checks, blockCount: roots.length };
}

function checkAltText(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const block of blocks) {
    const alt = imageAlt(block);
    if (alt === null) continue;
    const caption = figcaptionText(block);
    if (alt.trim() === '') {
      const suggested = caption || 'Describe the image for screen reader users';
      issues.push(issue({
        block,
        severity: 'error',
        category: 'accessibility',
        rule: 'missing-alt',
        title: 'Missing image alt text',
        explanation: 'Screen readers lack a description for this image. Add concise alt text matching the caption while keeping all block attributes intact.',
        patchedMarkup: withAlt(block.originalMarkup, suggested),
        autoFixable: true,
      }));
    } else if (WEAK_ALT.test(alt.trim()) || /\.(png|jpe?g|gif|svg|webp)$/i.test(alt.trim())) {
      const suggested = caption || 'Describe the subject and purpose of this image';
      issues.push(issue({
        block,
        severity: 'warning',
        category: 'accessibility',
        rule: 'weak-alt',
        title: 'Low-signal image alt text',
        explanation: 'The current alt text repeats a filename or generic label. Replace it with a short description of what the image shows.',
        patchedMarkup: withAlt(block.originalMarkup, suggested),
        autoFixable: true,
      }));
    }
  }
  return issues;
}

function checkHeadings(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headings = blocks.filter((block) => block.name === 'core/heading');
  const h1s = headings.filter((block) => headingLevel(block) === 1);
  if (h1s.length === 0 && blocks.length > 0) {
    const first = headings[0] ?? blocks[0];
    issues.push(issue({
      block: first,
      severity: 'warning',
      category: 'seo',
      rule: 'missing-h1',
      title: 'Missing H1 title',
      explanation: 'This document has no H1. Add a single top-level heading so the outline and search snippets have a clear title.',
      patchedMarkup: first.originalMarkup,
      autoFixable: false,
    }));
  }
  if (h1s.length > 1) {
    for (const extra of h1s.slice(1)) {
      issues.push(issue({
        block: extra,
        severity: 'warning',
        category: 'seo',
        rule: 'multiple-h1',
        title: 'Multiple H1 headings',
        explanation: 'More than one H1 makes the document outline ambiguous. Keep a single H1 and demote later titles.',
        patchedMarkup: retitleHeading(extra, 2),
        autoFixable: true,
      }));
    }
  }

  let lastLevel = 0;
  const seen = new Map<string, number>();
  for (const block of headings) {
    const level = headingLevel(block) ?? 2;
    const label = textContent(block.innerHTML).toLowerCase();
    if (label) {
      const prev = seen.get(label);
      if (prev) {
        issues.push(issue({
          block,
          severity: 'warning',
          category: 'seo',
          rule: 'duplicate-heading',
          title: 'Duplicate heading text',
          explanation: `This heading repeats earlier copy from block ${prev}. Use a distinct title so the outline stays scannable.`,
          patchedMarkup: block.originalMarkup,
          autoFixable: false,
        }));
      } else {
        seen.set(label, block.index);
      }
    }
    if (lastLevel > 0 && level > lastLevel + 1) {
      const nextLevel = Math.min(6, lastLevel + 1);
      issues.push(issue({
        block,
        severity: 'error',
        category: 'structure',
        rule: 'heading-skip',
        title: `Skipped heading level (H${lastLevel} → H${level})`,
        explanation: `Heading levels should increase by one. Change this H${level} to an H${nextLevel} so keyboard and screen reader navigation stay sequential.`,
        patchedMarkup: retitleHeading(block, nextLevel),
        autoFixable: true,
      }));
    }
    lastLevel = level;
  }
  return issues;
}

function checkEmptyBlocks(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const block of blocks) {
    if (block.selfClosing) continue;
    if (!['core/paragraph', 'core/heading', 'core/quote', 'core/list'].includes(block.name)) continue;
    if (block.innerBlocks.length > 0) continue;
    if (textContent(block.innerHTML) !== '') continue;
    issues.push(issue({
      block,
      severity: 'warning',
      category: 'structure',
      rule: 'empty-block',
      title: block.name === 'core/paragraph' ? 'Empty paragraph block' : 'Empty block',
      explanation: 'This block has no readable content and only adds stray vertical spacing in rendered markup.',
      patchedMarkup: '',
      autoFixable: true,
    }));
  }
  return issues;
}

function checkNesting(roots: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const block of roots) {
    const depth = nestingDepth(block);
    if (depth < 4) continue;
    issues.push(issue({
      block,
      severity: 'warning',
      category: 'structure',
      rule: 'deep-nesting',
      title: `Deeply nested ${shortName(block.name)} (${depth} levels)`,
      explanation: 'This container nests four or more levels deep. Flatten wrapper groups so the editor and front end stay easier to maintain.',
      patchedMarkup: block.originalMarkup,
      autoFixable: false,
    }));
  }
  return issues;
}

function checkLandmarksAndContrast(roots: ParsedBlock[], blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const markup = roots.map((block) => block.originalMarkup).join('\n');
  const hasLandmark = /<(header|main|nav|footer|aside)\b/i.test(markup)
    || blocks.some((block) => ['header', 'main', 'footer', 'nav', 'aside'].includes(String(block.attrs.tagName ?? '')));
  const layoutHeavy = roots.some((block) => ['core/columns', 'core/cover'].includes(block.name))
    || roots.filter((block) => block.name === 'core/group').length >= 2;
  if (layoutHeavy && !hasLandmark) {
    const target = roots[0] ?? blocks[0];
    if (target) {
      issues.push(issue({
        block: target,
        severity: 'warning',
        category: 'accessibility',
        rule: 'missing-landmark',
        title: 'Missing landmark regions',
        explanation: 'This layout uses several wrapper blocks but no header, main, or footer landmark. Add semantic tag names so assistive tech can jump between regions.',
        patchedMarkup: target.originalMarkup,
        autoFixable: false,
      }));
    }
  }

  for (const block of blocks) {
    const style = `${block.innerHTML} ${JSON.stringify(block.attrs)}`;
    const lightText = /color:\s*(#fff(?:fff)?|#f6f7f7|white)/i.test(style);
    const lightBg = /background(?:-color)?:\s*(#fff(?:fff)?|#f6f7f7|#f0f0f1|white)/i.test(style);
    const noBg = !/background(?:-color)?:/i.test(style);
    if (lightText && (lightBg || noBg)) {
      issues.push(issue({
        block,
        severity: 'warning',
        category: 'accessibility',
        rule: 'contrast-hint',
        title: 'Low contrast text hint',
        explanation: 'Light text appears without a dark background. Increase contrast so body copy meets WCAG AA.',
        patchedMarkup: block.originalMarkup,
        autoFixable: false,
      }));
    }
  }
  return issues;
}

function checkSeoAndReadability(blocks: ParsedBlock[]): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const paragraphs = blocks.filter((block) => block.name === 'core/paragraph');
  const words = paragraphs.map((block) => textContent(block.innerHTML)).join(' ').split(/\s+/).filter(Boolean);
  if (blocks.length > 0 && words.length > 0 && words.length < 40) {
    const target = paragraphs[0] ?? blocks[0];
    issues.push(issue({
      block: target,
      severity: 'info',
      category: 'seo',
      rule: 'thin-content',
      title: 'Thin body copy',
      explanation: 'The document has very little paragraph text. Add a concise description so search snippets and shoppers have enough context.',
      patchedMarkup: target.originalMarkup,
      autoFixable: false,
    }));
  }
  for (const block of paragraphs) {
    const text = textContent(block.innerHTML);
    const sentenceWords = text.split(/\s+/).filter(Boolean);
    if (sentenceWords.length > 45) {
      issues.push(issue({
        block,
        severity: 'info',
        category: 'seo',
        rule: 'readability',
        title: 'Long paragraph may hurt readability',
        explanation: 'This paragraph runs long. Split it so readers can scan the post more easily.',
        patchedMarkup: block.originalMarkup,
        autoFixable: false,
      }));
    }
  }
  return issues;
}
