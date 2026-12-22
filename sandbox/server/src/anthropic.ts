import type { AuditIssue } from '../../shared/types.js';
import { flattenBlocks, parseBlocks } from './parser.js';

export const HAIKU_MODEL = 'claude-3-5-haiku-latest';
export const HAIKU_MAX_TOKENS = 900;

export interface AnthropicMessageResponse {
  content: string;
}

export interface AnthropicClient {
  createMessage(apiKey: string, prompt: string): Promise<AnthropicMessageResponse>;
}

export function createAnthropicClient(fetchImpl: typeof fetch = fetch): AnthropicClient {
  return {
    async createMessage(apiKey: string, prompt: string): Promise<AnthropicMessageResponse> {
      const response = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: HAIKU_MODEL,
          max_tokens: HAIKU_MAX_TOKENS,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!response.ok) {
        throw new Error(`Anthropic request failed with status ${response.status}`);
      }

      const payload: unknown = await response.json();
      const content = extractText(payload);
      return { content };
    },
  };
}

function extractText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return '';
  }
  const content = (payload as { content?: unknown }).content;
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((part) => {
      if (part && typeof part === 'object' && (part as { type?: string }).type === 'text') {
        return String((part as { text?: string }).text ?? '');
      }
      return '';
    })
    .join('\n')
    .trim();
}

export function buildHaikuPrompt(markup: string, issues: AuditIssue[]): string {
  const compactIssues = issues.slice(0, 12).map((issue) => ({
    id: issue.id,
    blockIndex: issue.blockIndex,
    blockName: issue.blockName,
    rule: issue.rule,
    title: issue.title,
  }));

  return [
    'You are a WordPress Gutenberg editor assistant.',
    'Return ONLY JSON: {"issues":[...]} with at most 4 items.',
    'Each item must include id, blockIndex, blockName, severity, category, rule, title, explanation, originalMarkup, patchedMarkup, autoFixable.',
    'severity is error|warning|info. category is accessibility|seo|structure|performance.',
    'patchedMarkup must keep valid <!-- wp:... --> delimiters and change only the targeted block.',
    'Do not invent new blocks. Do not wrap the JSON in markdown.',
    `Existing deterministic findings: ${JSON.stringify(compactIssues)}`,
    'Document markup:',
    markup,
  ].join('\n');
}

const SEVERITIES = new Set(['error', 'warning', 'info']);
const CATEGORIES = new Set(['accessibility', 'seo', 'structure', 'performance']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseHaikuIssues(raw: string, markup: string): AuditIssue[] | null {
  const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.issues)
      ? parsed.issues
      : null;
  if (!list) {
    return null;
  }

  const blocks = flattenBlocks(parseBlocks(markup));
  const issues: AuditIssue[] = [];

  for (const item of list.slice(0, 4)) {
    if (!isRecord(item)) {
      return null;
    }
    const blockIndex = item.blockIndex;
    const blockName = item.blockName;
    const severity = item.severity;
    const category = item.category;
    if (
      typeof item.id !== 'string' ||
      typeof blockIndex !== 'number' ||
      typeof blockName !== 'string' ||
      typeof severity !== 'string' ||
      typeof category !== 'string' ||
      typeof item.rule !== 'string' ||
      typeof item.title !== 'string' ||
      typeof item.explanation !== 'string' ||
      typeof item.originalMarkup !== 'string' ||
      typeof item.patchedMarkup !== 'string' ||
      typeof item.autoFixable !== 'boolean' ||
      !SEVERITIES.has(severity) ||
      !CATEGORIES.has(category)
    ) {
      return null;
    }

    const block = blocks.find((candidate) => candidate.index === blockIndex);
    if (!block || block.name !== blockName) {
      return null;
    }
    if (!item.patchedMarkup.includes('<!-- wp:') && item.patchedMarkup !== '') {
      return null;
    }

    issues.push({
      id: item.id.startsWith('haiku-') ? item.id : `haiku-${item.id}`,
      blockIndex,
      blockName,
      severity: severity as AuditIssue['severity'],
      category: category as AuditIssue['category'],
      rule: item.rule,
      title: item.title,
      explanation: item.explanation,
      originalMarkup: block.originalMarkup,
      patchedMarkup: item.patchedMarkup,
      autoFixable: item.autoFixable,
      source: 'claude-haiku',
    });
  }

  return issues;
}
