const TAG_RE = /<[^>]+>/g;
const ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

export function stripTags(html: string): string {
  return decodeEntities(html.replace(TAG_RE, ' ')).replace(/\s+/g, ' ').trim();
}

export function decodeEntities(value: string): string {
  return value.replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITY_MAP[entity] ?? entity);
}

export function getAttr(tag: string, name: string): string | null {
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(pattern);
  if (!match) {
    return null;
  }
  return match[1] ?? match[2] ?? match[3] ?? '';
}

export function hasAttr(tag: string, name: string): boolean {
  return new RegExp(`\\b${name}\\b`, 'i').test(tag);
}

export function findTags(html: string, tagName: string): string[] {
  const pattern = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  return html.match(pattern) ?? [];
}

export function findAnchors(html: string): Array<{ tag: string; text: string; href: string | null }> {
  const anchors: Array<{ tag: string; text: string; href: string | null }> = [];
  const pattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null = pattern.exec(html);
  while (match) {
    const tag = `<a${match[1] ?? ''}>`;
    anchors.push({
      tag,
      text: stripTags(match[2] ?? ''),
      href: getAttr(tag, 'href'),
    });
    match = pattern.exec(html);
  }
  return anchors;
}

export function headingLevelFromHtml(html: string): number | null {
  const match = html.match(/<h([1-6])\b/i);
  if (!match?.[1]) {
    return null;
  }
  return Number(match[1]);
}

export function replaceHeadingLevel(markup: string, from: number, to: number): string {
  return markup
    .replace(new RegExp(`<h${from}\\b`, 'gi'), `<h${to}`)
    .replace(new RegExp(`</h${from}>`, 'gi'), `</h${to}>`)
    .replace(/"level"\s*:\s*\d+/, `"level":${to}`);
}

export function setImageAlt(markup: string, alt: string): string {
  if (/<img\b[^>]*\balt\s*=/i.test(markup)) {
    return markup.replace(/(<img\b[^>]*\balt\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/i, `$1"${alt}"`);
  }
  return markup.replace(/<img\b/i, `<img alt="${alt}"`);
}

export function wordCount(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}
