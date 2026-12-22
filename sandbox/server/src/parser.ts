export interface ParsedBlock {
  name: string;
  attrs: Record<string, unknown>;
  innerHTML: string;
  innerBlocks: ParsedBlock[];
  originalMarkup: string;
  start: number;
  end: number;
  depth: number;
  index: number;
  selfClosing: boolean;
}

interface OpenComment {
  name: string;
  attrs: Record<string, unknown>;
  selfClosing: boolean;
  start: number;
  end: number;
}

const BLOCK_NAME = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;

function normalizeBlockName(name: string): string {
  return name.includes('/') ? name : `core/${name}`;
}

function skipWhitespace(source: string, index: number): number {
  while (index < source.length && /\s/.test(source[index] ?? '')) {
    index += 1;
  }
  return index;
}

function readJsonObject(source: string, start: number): { value: Record<string, unknown>; end: number } | null {
  if (source[start] !== '{') {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < source.length; i += 1) {
    const char = source[i] ?? '';
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        const raw = source.slice(start, i + 1);
        try {
          const parsed: unknown = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return { value: parsed as Record<string, unknown>, end: i + 1 };
          }
        } catch {
          return { value: {}, end: i + 1 };
        }
        return { value: {}, end: i + 1 };
      }
    }
  }

  return null;
}

function readComment(source: string, start: number): OpenComment | { closing: string; start: number; end: number } | null {
  if (!source.startsWith('<!--', start)) {
    return null;
  }

  let i = skipWhitespace(source, start + 4);
  let closing = false;
  if (source[i] === '/') {
    closing = true;
    i = skipWhitespace(source, i + 1);
  }

  if (!source.startsWith('wp:', i)) {
    return null;
  }
  i += 3;

  const nameStart = i;
  while (i < source.length && /[a-z0-9/-]/.test(source[i] ?? '')) {
    i += 1;
  }
  const rawName = source.slice(nameStart, i);
  if (!BLOCK_NAME.test(rawName)) {
    return null;
  }
  const name = normalizeBlockName(rawName);

  i = skipWhitespace(source, i);

  if (closing) {
    if (!source.startsWith('-->', i)) {
      return null;
    }
    return { closing: name, start, end: i + 3 };
  }

  let attrs: Record<string, unknown> = {};
  if (source[i] === '{') {
    const json = readJsonObject(source, i);
    if (!json) {
      return null;
    }
    attrs = json.value;
    i = skipWhitespace(source, json.end);
  }

  let selfClosing = false;
  if (source[i] === '/') {
    selfClosing = true;
    i = skipWhitespace(source, i + 1);
  }

  if (!source.startsWith('-->', i)) {
    return null;
  }

  return { name, attrs, selfClosing, start, end: i + 3 };
}

function nextComment(source: string, from: number): number {
  return source.indexOf('<!--', from);
}

export function parseBlocks(markup: string): ParsedBlock[] {
  const roots: ParsedBlock[] = [];
  const stack: ParsedBlock[] = [];
  let cursor = 0;
  let index = 0;

  const attach = (block: ParsedBlock): void => {
    const parent = stack[stack.length - 1];
    if (parent) {
      parent.innerBlocks.push(block);
    } else {
      roots.push(block);
    }
  };

  while (cursor < markup.length) {
    const commentStart = nextComment(markup, cursor);
    if (commentStart === -1) {
      break;
    }

    const comment = readComment(markup, commentStart);
    if (!comment) {
      cursor = commentStart + 4;
      continue;
    }

    if ('closing' in comment) {
      const current = stack[stack.length - 1];
      if (current && current.name === comment.closing) {
        current.innerHTML = markup.slice(current.end, comment.start);
        current.originalMarkup = markup.slice(current.start, comment.end);
        current.end = comment.end;
        stack.pop();
      }
      cursor = comment.end;
      continue;
    }

    const block: ParsedBlock = {
      name: comment.name,
      attrs: comment.attrs,
      innerHTML: '',
      innerBlocks: [],
      originalMarkup: markup.slice(comment.start, comment.end),
      start: comment.start,
      end: comment.end,
      depth: stack.length,
      index: index,
      selfClosing: comment.selfClosing,
    };
    index += 1;
    attach(block);

    if (!comment.selfClosing) {
      stack.push(block);
    }
    cursor = comment.end;
  }

  while (stack.length > 0) {
    const open = stack.pop();
    if (!open) {
      break;
    }
    open.innerHTML = markup.slice(open.end);
    open.originalMarkup = markup.slice(open.start);
  }

  return roots;
}

export function flattenBlocks(blocks: ParsedBlock[]): ParsedBlock[] {
  const flat: ParsedBlock[] = [];
  const walk = (nodes: ParsedBlock[]): void => {
    for (const node of nodes) {
      flat.push(node);
      walk(node.innerBlocks);
    }
  };
  walk(blocks);
  return flat;
}

export function serializeBlocks(blocks: ParsedBlock[]): string {
  return blocks.map((block) => block.originalMarkup).join('\n\n');
}
