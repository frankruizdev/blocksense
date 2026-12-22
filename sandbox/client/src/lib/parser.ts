export interface ParsedBlock {
  index: number;
  topLevelIndex: number;
  name: string;
  attrs: Record<string, unknown>;
  innerHTML: string;
  innerBlocks: ParsedBlock[];
  originalMarkup: string;
  depth: number;
  parentIndex: number | null;
  selfClosing: boolean;
}

interface ScanResult {
  block: ParsedBlock;
  end: number;
}

const OPEN_PREFIX = '<!-- wp:';

export function parseBlocks(markup: string): ParsedBlock[] {
  const roots: ParsedBlock[] = [];
  let cursor = 0;
  while (cursor < markup.length) {
    const start = markup.indexOf(OPEN_PREFIX, cursor);
    if (start === -1) break;
    const scanned = scanBlock(markup, start, 1, null);
    if (!scanned) {
      cursor = start + OPEN_PREFIX.length;
      continue;
    }
    roots.push(scanned.block);
    cursor = scanned.end;
  }
  assignIndexes(roots);
  return roots;
}

export function flattenBlocks(blocks: ParsedBlock[]): ParsedBlock[] {
  const out: ParsedBlock[] = [];
  const walk = (list: ParsedBlock[]) => {
    for (const block of list) {
      out.push(block);
      walk(block.innerBlocks);
    }
  };
  walk(blocks);
  return out;
}

export function countBlocks(blocks: ParsedBlock[]): number {
  return flattenBlocks(blocks).length;
}

export function nestingDepth(block: ParsedBlock): number {
  if (block.innerBlocks.length === 0) return 1;
  return 1 + Math.max(...block.innerBlocks.map(nestingDepth));
}

export function serializeBlocks(blocks: ParsedBlock[]): string {
  return blocks.map((block) => block.originalMarkup).join('\n\n');
}

function assignIndexes(blocks: ParsedBlock[]): void {
  let next = 1;
  const walk = (block: ParsedBlock, parentIndex: number | null, topLevelIndex: number) => {
    block.index = next;
    next += 1;
    block.parentIndex = parentIndex;
    block.topLevelIndex = topLevelIndex;
    for (const child of block.innerBlocks) {
      walk(child, block.index, topLevelIndex);
    }
  };
  blocks.forEach((block, i) => walk(block, null, i + 1));
}

function scanBlock(
  markup: string,
  start: number,
  depth: number,
  parentIndex: number | null,
): ScanResult | null {
  const openEnd = markup.indexOf('-->', start);
  if (openEnd === -1) return null;
  const openComment = markup.slice(start, openEnd + 3);
  const header = parseOpenComment(openComment);
  if (!header) return null;

  if (header.selfClosing) {
    const originalMarkup = openComment;
    return {
      end: openEnd + 3,
      block: {
        index: 0,
        topLevelIndex: 0,
        name: header.name,
        attrs: header.attrs,
        innerHTML: '',
        innerBlocks: [],
        originalMarkup,
        depth,
        parentIndex,
        selfClosing: true,
      },
    };
  }

  const closeToken = `<!-- /wp:${header.rawName} -->`;
  let cursor = openEnd + 3;
  const innerBlocks: ParsedBlock[] = [];
  let innerHTML = '';

  while (cursor < markup.length) {
    const nextOpen = markup.indexOf(OPEN_PREFIX, cursor);
    const nextClose = markup.indexOf(closeToken, cursor);
    if (nextClose === -1) return null;

    if (nextOpen !== -1 && nextOpen < nextClose) {
      innerHTML += markup.slice(cursor, nextOpen);
      const child = scanBlock(markup, nextOpen, depth + 1, null);
      if (!child) {
        innerHTML += markup.slice(nextOpen, nextOpen + OPEN_PREFIX.length);
        cursor = nextOpen + OPEN_PREFIX.length;
        continue;
      }
      innerBlocks.push(child.block);
      innerHTML += child.block.originalMarkup;
      cursor = child.end;
      continue;
    }

    innerHTML += markup.slice(cursor, nextClose);
    const end = nextClose + closeToken.length;
    const originalMarkup = markup.slice(start, end);
    return {
      end,
      block: {
        index: 0,
        topLevelIndex: 0,
        name: header.name,
        attrs: header.attrs,
        innerHTML: innerHTML.trim(),
        innerBlocks,
        originalMarkup,
        depth,
        parentIndex,
        selfClosing: false,
      },
    };
  }

  return null;
}

function parseOpenComment(comment: string): {
  name: string;
  rawName: string;
  attrs: Record<string, unknown>;
  selfClosing: boolean;
} | null {
  const match = comment.match(/^<!--\s+wp:([a-z0-9-]+(?:\/[a-z0-9-]+)?)\s*([\s\S]*?)\s*(\/)?-->$/);
  if (!match) return null;
  const rawName = match[1];
  const name = rawName.includes('/') ? rawName : `core/${rawName}`;
  const rawAttrs = match[2]?.trim() ?? '';
  const selfClosing = Boolean(match[3]) || /\/\s*$/.test(rawAttrs);
  let attrs: Record<string, unknown> = {};
  const jsonText = rawAttrs.replace(/\/\s*$/, '').trim();
  if (jsonText.startsWith('{')) {
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        attrs = parsed as Record<string, unknown>;
      }
    } catch {
      attrs = {};
    }
  }
  return { name, rawName, attrs, selfClosing };
}

export function textContent(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function headingLevel(block: ParsedBlock): number | null {
  if (block.name !== 'core/heading') return null;
  const attrLevel = block.attrs.level;
  if (typeof attrLevel === 'number' && attrLevel >= 1 && attrLevel <= 6) return attrLevel;
  const match = block.innerHTML.match(/<h([1-6])\b/i);
  return match ? Number(match[1]) : 2;
}

export function imageAlt(block: ParsedBlock): string | null {
  if (block.name !== 'core/image' && block.name !== 'core/cover') return null;
  const match = block.innerHTML.match(/<img\b[^>]*\balt=(["'])(.*?)\1/i);
  if (!match) {
    if (/<img\b/i.test(block.innerHTML)) return '';
    return null;
  }
  return match[2];
}

export function figcaptionText(block: ParsedBlock): string {
  const match = block.innerHTML.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
  return match ? textContent(match[1]) : '';
}
