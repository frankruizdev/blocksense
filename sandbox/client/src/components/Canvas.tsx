import { flattenBlocks, headingLevel, parseBlocks, textContent, type ParsedBlock } from '../lib/parser';
import type { AuditIssue } from '@shared/types';
import { COPY } from '../lib/copy';

interface CanvasProps {
  markup: string;
  title: string;
  category: string;
  presetLabel: string;
  selectedIndex: number | null;
  issues: AuditIssue[];
  view: 'visual' | 'markup';
  onMarkupChange: (value: string) => void;
  onSelect: (index: number) => void;
}

export function Canvas({
  markup,
  title,
  category,
  presetLabel,
  selectedIndex,
  issues,
  view,
  onMarkupChange,
  onSelect,
}: CanvasProps) {
  const roots = parseBlocks(markup);
  const empty = !markup.trim();
  if (view === 'markup' || empty) {
    return (
      <div className="markup-pane">
        {empty ? <p className="empty-editor">{COPY.emptyEditor}</p> : null}
        <label>
          <span className="visually-hidden">Gutenberg block markup</span>
          <textarea
            className="markup-editor"
            value={markup}
            onChange={(event) => onMarkupChange(event.target.value)}
            spellCheck={false}
          />
        </label>
      </div>
    );
  }

  return (
    <article className="paper">
      <div className="paper-kicker">
        <span>Gutenberg Editor Preview · Built-in Sample Draft</span>
        <span>Blocks 1–{roots.length}</span>
      </div>
      <h2 className="visually-hidden">{COPY.canvasHeading}</h2>
      {roots.map((block) => (
        <BlockCard
          key={block.index}
          block={block}
          selected={selectedIndex === block.topLevelIndex}
          issue={issues.find((item) => item.blockIndex === block.topLevelIndex && item.source === 'deterministic')}
          onSelect={onSelect}
          titleFallback={title}
          category={category}
          presetLabel={presetLabel}
        />
      ))}
    </article>
  );
}

function BlockCard({
  block,
  selected,
  issue,
  onSelect,
  titleFallback,
  category,
  presetLabel,
}: {
  block: ParsedBlock;
  selected: boolean;
  issue?: AuditIssue;
  onSelect: (index: number) => void;
  titleFallback: string;
  category: string;
  presetLabel: string;
}) {
  const severityClass = selected && issue?.severity === 'error'
    ? 'selected-error'
    : selected && issue
      ? 'selected-warning'
      : '';
  const level = headingLevel(block);
  const text = textContent(block.innerHTML);
  const isTitle = block.name === 'core/heading' && level === 1;

  return (
    <section
      className={`block-card ${severityClass}`}
      data-block-index={block.topLevelIndex}
      onClick={() => onSelect(block.topLevelIndex)}
    >
      <div className="block-pill mono">
        Block {block.topLevelIndex} · {block.name}
        {level ? ` · H${level}` : ''}
        {issue ? ` · ${issue.severity === 'error' ? 'Error' : 'Warning'}: ${issue.title}` : ''}
        {selected ? ' · Selected in BlockSense' : ''}
      </div>
      {isTitle ? (
        <>
          <h2 className="post-title">{text || titleFallback}</h2>
          <p className="post-meta">Post · {presetLabel} Preset · Category: {category} · core/post-title (H1)</p>
        </>
      ) : null}
      {!isTitle && block.name === 'core/heading' && level ? (
        createHeading(level, text)
      ) : null}
      {block.name === 'core/paragraph' && text === '' ? (
        <div className="empty-block">No content inside &lt;p&gt;&lt;/p&gt; — creates stray vertical spacing in rendered markup.</div>
      ) : null}
      {block.name === 'core/paragraph' && text ? <p>{text}</p> : null}
      {block.name === 'core/image' ? (
        <figure>
          <img src={imageSrc(block.innerHTML)} alt={imageAltAttr(block.innerHTML)} onError={fallbackImage} />
          {caption(block.innerHTML) ? <figcaption>{caption(block.innerHTML)}</figcaption> : null}
        </figure>
      ) : null}
      {block.innerBlocks.length > 0 ? (
        <div className="nested-crumbs mono">
          {flattenBlocks([block]).map((item) => item.name.replace('core/', '')).join(' › ')}
          {` (depth ${Math.max(...flattenBlocks([block]).map((item) => item.depth))})`}
        </div>
      ) : null}
      {block.innerBlocks.map((child) => (
        <NestedBlock key={child.index} block={child} />
      ))}
      {block.name === 'core/buttons' ? <p>{text || 'Button'}</p> : null}
    </section>
  );
}

function NestedBlock({ block }: { block: ParsedBlock }) {
  const level = headingLevel(block);
  const text = textContent(block.innerHTML);
  return (
    <div className="nested-block">
      {block.name === 'core/heading' && level ? createHeading(level, text) : null}
      {block.name === 'core/paragraph' && text ? <p>{text}</p> : null}
      {block.name === 'core/image' ? (
        <figure>
          <img src={imageSrc(block.innerHTML)} alt={imageAltAttr(block.innerHTML)} onError={fallbackImage} />
        </figure>
      ) : null}
      {block.innerBlocks.map((child) => <NestedBlock key={child.index} block={child} />)}
    </div>
  );
}

function createHeading(level: number, text: string) {
  const Tag = (`h${Math.min(6, Math.max(1, level))}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6');
  return <Tag>{text}</Tag>;
}

function imageSrc(html: string): string {
  return html.match(/<img\b[^>]*\bsrc=(["'])(.*?)\1/i)?.[2] ?? '/pattern-grid.svg';
}

function fallbackImage(event: { currentTarget: HTMLImageElement }) {
  if (event.currentTarget.src.endsWith('/pattern-grid.svg')) return;
  event.currentTarget.src = '/pattern-grid.svg';
}

function imageAltAttr(html: string): string {
  return html.match(/<img\b[^>]*\balt=(["'])(.*?)\1/i)?.[2] ?? '';
}

function caption(html: string): string {
  const match = html.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
  return match ? textContent(match[1]) : '';
}
