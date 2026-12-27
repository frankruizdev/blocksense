import type { AuditIssue, AuditSummary, IssueCategory, IssueSeverity } from '@shared/types';
import { COPY } from '../lib/copy';
import { diffStats, unifiedDiff } from '../lib/diff';
import type { RuleCheck } from '../lib/rules';
import { passedCount } from '../lib/score';

interface InspectorProps {
  summary: AuditSummary;
  checks: RuleCheck[];
  issues: AuditIssue[];
  selectedIndex: number | null;
  selectedIssueId: string | null;
  expandedId: string | null;
  dismissed: Set<string>;
  applied: Set<string>;
  severityFilter: 'all' | IssueSeverity;
  categoryFilter: 'all' | IssueCategory;
  live: boolean;
  empty?: boolean;
  onSeverity: (value: 'all' | IssueSeverity) => void;
  onCategory: (value: 'all' | IssueCategory) => void;
  onLocate: (index: number, issueId?: string) => void;
  onExpand: (id: string | null) => void;
  onApply: (issue: AuditIssue) => void;
  onApplyAll: () => void;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
  onUndo: () => void;
  onCopy: () => void;
  canUndo: boolean;
  className?: string;
}

export function Inspector(props: InspectorProps) {
  const stage1 = props.issues.filter((issue) => issue.source === 'deterministic');
  const stage2 = props.issues.filter((issue) => issue.source === 'claude-haiku');
  const visible1 = stage1.filter((issue) => matches(issue, props));
  const visible2 = stage2.filter((issue) => matches(issue, props));
  const passed = props.empty ? 0 : passedCount(props.checks);
  const errorCount = props.empty ? 0 : props.summary.errorCount;
  const warningCount = props.empty ? 0 : props.summary.warningCount;
  const hasStage1 = stage1.length > 0;
  const filtersActive = props.severityFilter !== 'all' || props.categoryFilter !== 'all';
  const selected = stage1.find((issue) => issue.id === props.selectedIssueId)
    ?? stage1.find((issue) => issue.blockIndex === props.selectedIndex);

  return (
    <aside
      className={`sidebar ${props.className ?? ''}`}
      id="blocksense-sidebar"
      role={props.className?.split(/\s+/).includes('open') ? 'dialog' : undefined}
      aria-modal={props.className?.split(/\s+/).includes('open') ? true : undefined}
      aria-label="BlockSense"
      tabIndex={props.className?.split(/\s+/).includes('open') ? -1 : undefined}
    >
      <div className="sidebar-head">
        <div>
          <h2>{COPY.sidebarHeading}</h2>
          <div className="meta">2-Stage Audit · PluginSidebar parity</div>
        </div>
      </div>
      <div className="summary tabular">
        <div className="stat errors"><strong>{errorCount}</strong>Errors</div>
        <div className="stat warnings"><strong>{warningCount}</strong>Warnings</div>
        <div className="stat passed"><strong>{passed}</strong>Passed</div>
      </div>
      <div className="score-row tabular">
        <span>{props.empty ? COPY.emptyScore : `Score ${props.summary.score}`} · Parser: &lt;!-- wp:* --&gt; deterministic</span>
        <span>{props.summary.mode === 'demo' ? 'Instant · $0' : 'Live AI'}</span>
      </div>
      {selected ? (
        <div className="context-chip">
          <span>Inspecting Block {selected.blockIndex} · {selected.blockName}</span>
          <button type="button" className="btn" onClick={() => props.onLocate(selected.blockIndex)}>{COPY.viewBlock}</button>
        </div>
      ) : null}
      <div className="filters" role="group" aria-label="Severity filters">
        {(['all', 'error', 'warning', 'info'] as const).map((value) => (
          <button key={value} type="button" aria-pressed={props.severityFilter === value} onClick={() => props.onSeverity(value)}>
            {value === 'all' ? 'All' : value === 'info' ? 'Suggestion' : value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
      <div className="filters" role="group" aria-label="Category filters">
        {(['all', 'accessibility', 'seo', 'structure', 'performance'] as const).map((value) => (
          <button key={value} type="button" aria-pressed={props.categoryFilter === value} onClick={() => props.onCategory(value)}>
            {value === 'all' ? 'All categories' : value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>

      <div className="section-label"><h3>{COPY.stage1}</h3><span>Pure TS · $0</span></div>
      {props.empty ? <p>{COPY.emptyEditor}</p> : null}
      {!props.empty && visible1.length === 0 && hasStage1 && filtersActive ? <p>{COPY.noFilterMatch}</p> : null}
      {!props.empty && visible1.length === 0 && !hasStage1 ? <p>{COPY.cleanDocument}</p> : null}
      {visible1.map((issue) => (
        <div key={issue.id} className={`finding ${props.selectedIssueId === issue.id ? 'active' : ''}`}>
          <div>
            <span className={`sev ${issue.severity}`}>{issue.severity === 'info' ? 'Suggestion' : issue.severity}</span>
            <h3>{issue.title}</h3>
            <p>Block {issue.blockIndex} · {issue.blockName}</p>
          </div>
          <button type="button" className="btn" onClick={() => props.onLocate(issue.blockIndex, issue.id)}>
            {props.selectedIssueId === issue.id ? COPY.selected : COPY.locate}
          </button>
        </div>
      ))}
      {props.empty ? null : (
        <div className="finding">
          <div>
            <h3>✓ {passed} Passed: {props.checks.filter((check) => check.passed).map((check) => check.label).join(', ') || 'none'}</h3>
          </div>
        </div>
      )}

      <div className="section-label"><h3>{COPY.stage2}</h3><span>{props.summary.mode === 'demo' ? '+ AI Patch · Demo' : '+ AI Patch'}</span></div>
      <div className="patch-actions" style={{ marginBottom: 8 }}>
        <button type="button" className="btn" onClick={props.onApplyAll}>{COPY.applyAll}</button>
        <button type="button" className="btn" onClick={props.onUndo} disabled={!props.canUndo}>{COPY.undo}</button>
        <button type="button" className="btn" onClick={props.onCopy}>{COPY.copyMarkup}</button>
      </div>
      {visible2.map((issue) => (
        <PatchCard
          key={issue.id}
          issue={issue}
          expanded={props.expandedId === issue.id}
          dismissed={props.dismissed.has(issue.id)}
          applied={props.applied.has(issue.id)}
          onExpand={props.onExpand}
          onApply={props.onApply}
          onDismiss={props.onDismiss}
          onRestore={props.onRestore}
          onUndo={props.onUndo}
        />
      ))}
    </aside>
  );
}

function matches(issue: AuditIssue, props: InspectorProps): boolean {
  if (props.severityFilter !== 'all' && issue.severity !== props.severityFilter) return false;
  if (props.categoryFilter !== 'all' && issue.category !== props.categoryFilter) return false;
  return true;
}

function PatchCard({
  issue, expanded, dismissed, applied, onExpand, onApply, onDismiss, onRestore, onUndo,
}: {
  issue: AuditIssue;
  expanded: boolean;
  dismissed: boolean;
  applied: boolean;
  onExpand: (id: string | null) => void;
  onApply: (issue: AuditIssue) => void;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
  onUndo: () => void;
}) {
  if (dismissed) {
    return (
      <div className="patch-card">
        <p>Dismissed · {issue.title}</p>
        <button type="button" className="btn" onClick={() => onRestore(issue.id)}>{COPY.restore}</button>
      </div>
    );
  }
  const lines = unifiedDiff(issue.originalMarkup, issue.patchedMarkup || '(removed)');
  const stats = diffStats(lines);
  return (
    <article className="patch-card">
      <span className={`sev ${issue.severity}`}>{issue.severity === 'info' ? 'Suggestion' : issue.severity}</span>
      {' '}Block {issue.blockIndex} · {issue.blockName}
      <h3>{issue.title}</h3>
      <p>{issue.explanation}</p>
      {applied ? (
        <>
          <p>✓ Applied to Block {issue.blockIndex}</p>
          <button type="button" className="btn" onClick={onUndo}>{COPY.undoPatch}</button>
        </>
      ) : expanded ? (
        <>
          <div className="diff-box">
            <div className="diff-head"><span>{COPY.diffHeader}</span><span>−{stats.removed} / +{stats.added}</span></div>
            {lines.map((line, index) => (
              <div key={`${line.kind}-${index}`} className={`diff-line ${line.kind}`}>
                <span>{line.kind === 'del' ? '−' : line.kind === 'add' ? '+' : ' '}</span>
                <span>{line.text}</span>
              </div>
            ))}
          </div>
          <div className="patch-actions">
            <button type="button" className="btn btn-primary" onClick={() => onApply(issue)}>{COPY.applyPatch}</button>
            <button type="button" className="btn" onClick={() => onDismiss(issue.id)}>{COPY.dismiss}</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn" onClick={() => onExpand(issue.id)}>{COPY.viewDiff}</button>
      )}
    </article>
  );
}
