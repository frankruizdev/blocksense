import { useEffect, useMemo, useRef, useState } from 'react';
import type { AuditIssue, AuditSummary, IssueCategory, IssueSeverity } from '@shared/types';
import { Canvas } from './components/Canvas';
import { Inspector } from './components/Inspector';
import { Logo } from './components/Logo';
import { AuditClientError, auditMarkup } from './lib/api';
import { COPY, patchAppliedMessage } from './lib/copy';
import { runDemoAudit } from './lib/demo';
import { applyIssuePatches } from './lib/patch';
import { PRESETS, getPreset, type PresetId } from './lib/presets';
import { runStage1 } from './lib/rules';

const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isVisible(element: HTMLElement): boolean {
  let node: HTMLElement | null = element;
  while (node) {
    if (node.hasAttribute('hidden')) return false;
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    node = node.parentElement;
  }
  return true;
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isVisible);
}

export default function App() {
  const [presetId, setPresetId] = useState<PresetId>('blog-post');
  const preset = getPreset(presetId);
  const [markup, setMarkup] = useState(preset.markup);
  const [view, setView] = useState<'visual' | 'markup'>('visual');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(() => runStage1(preset.markup).issues[0]?.blockIndex ?? null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(() => runStage1(preset.markup).issues[0]?.id ?? null);
  const drawerButtonRef = useRef<HTMLButtonElement | null>(null);
  const byokButtonRef = useRef<HTMLButtonElement | null>(null);
  const [mode, setMode] = useState<AuditSummary['mode']>('demo');
  const [liveIssues, setLiveIssues] = useState<AuditIssue[] | null>(null);
  const [byokOpen, setByokOpen] = useState(false);
  const [byokKey, setByokKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState('');
  const [status, setStatus] = useState('Instant Demo Mode is active. Stage 1 checks ran locally.');
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'all' | IssueSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [mobileTab, setMobileTab] = useState<'editor' | 'audit'>('audit');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const emptyMarkup = !markup.trim();
  const demo = useMemo(() => runDemoAudit(markup), [markup]);
  const stage1 = useMemo(() => runStage1(markup), [markup]);
  const issues = emptyMarkup ? [] : (liveIssues ?? demo.issues);
  const summary = emptyMarkup
    ? { score: 0, blockCount: 0, errorCount: 0, warningCount: 0, infoCount: 0, mode }
    : liveIssues
      ? { ...demo.summary, mode, errorCount: stage1.issues.filter((i) => i.severity === 'error').length, warningCount: stage1.issues.filter((i) => i.severity === 'warning').length, infoCount: stage1.issues.filter((i) => i.severity === 'info').length, blockCount: stage1.blockCount }
      : demo.summary;
  const findingCount = summary.errorCount + summary.warningCount;
  const stage2 = issues.filter((issue) => issue.source === 'claude-haiku');

  useEffect(() => {
    const first = stage2.find((issue) => !dismissed.has(issue.id) && !applied.has(issue.id));
    setExpandedId(first?.id ?? null);
  }, [markup, liveIssues]);

  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = document.getElementById('blocksense-sidebar');
    if (!drawer) return;
    getFocusable(drawer)[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawerOpen(false);
        drawerButtonRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable(drawer);
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (active === first || !drawer.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !drawer.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  useEffect(() => {
    if (!byokOpen || drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setByokOpen(false);
      byokButtonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [byokOpen, drawerOpen]);

  function closeDrawer() {
    setDrawerOpen(false);
    drawerButtonRef.current?.focus();
  }

  function loadPreset(id: PresetId) {
    const next = getPreset(id);
    setPresetId(id);
    setMarkup(next.markup);
    setLiveIssues(null);
    setMode('demo');
    setApplied(new Set());
    setDismissed(new Set());
    setHistory([]);
    const firstIssue = runStage1(next.markup).issues[0];
    setSelectedIndex(firstIssue?.blockIndex ?? null);
    setSelectedIssueId(firstIssue?.id ?? null);
    setBanner('');
    setStatus(`Loaded ${next.label} in Instant Demo Mode.`);
  }

  function locate(index: number, issueId?: string) {
    setSelectedIndex(index);
    setSelectedIssueId(issueId ?? stage1.issues.find((issue) => issue.blockIndex === index)?.id ?? null);
    setMobileTab('editor');
    if (drawerOpen) closeDrawer();
    window.setTimeout(() => {
      document.querySelector(`[data-block-index="${index}"]`)?.scrollIntoView({ block: 'center' });
    }, 50);
  }

  function applyIssues(toApply: AuditIssue[]) {
    const safe = toApply.filter((issue) => issue.autoFixable && !dismissed.has(issue.id));
    if (safe.length === 0) return;
    setHistory((prev) => [...prev, markup]);
    const result = applyIssuePatches(markup, safe);
    setMarkup(result.patchedDocument);
    setApplied((prev) => new Set([...prev, ...safe.map((issue) => issue.id)]));
    setLiveIssues(null);
    setMode('demo');
    if (safe.length === 1) {
      setStatus(patchAppliedMessage(safe[0].blockName));
      return;
    }
    const remaining = runStage1(result.patchedDocument).issues;
    setStatus(remaining.length > 0 ? COPY.safePatchesApplied : COPY.allApplied);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (previous === undefined) return;
    setHistory((prev) => prev.slice(0, -1));
    setMarkup(previous);
    setApplied(new Set());
    setLiveIssues(null);
    setStatus('Undid the last patch. Stage 1 rules re-ran automatically.');
  }

  async function runLive() {
    setLoading(true);
    setBanner('');
    setStatus(COPY.loadingLive);
    try {
      const response = await auditMarkup(
        { markup, mode: 'live-ai', presetId },
        byokKey.trim() || undefined,
      );
      setLiveIssues(response.issues);
      setMode(byokKey.trim() ? 'byok' : 'live-ai');
      setStatus('Live AI audit complete.');
    } catch (error) {
      if (error instanceof AuditClientError && error.code === 'rate-limit') {
        setBanner(COPY.rateLimit);
        setStatus(COPY.rateLimit);
      } else if (error instanceof AuditClientError && error.code === 'invalid-schema') {
        setBanner(COPY.invalidSchema);
        setStatus(COPY.invalidSchema);
      } else {
        setBanner(COPY.liveFailed);
        setStatus(COPY.liveFailed);
      }
    } finally {
      setLoading(false);
    }
  }

  async function copyMarkup() {
    await navigator.clipboard.writeText(markup);
    setStatus('Patched markup copied to the clipboard.');
  }

  const inspectorClass = `${drawerOpen ? 'open' : ''} ${mobileTab === 'audit' ? 'mobile-open' : ''}`;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <h1>
            {COPY.title}
            <span className="visually-hidden"> — {COPY.tagline}</span>
          </h1>
          <a className="badge hide-mobile" href="https://github.com/frankruizdev/blocksense/blob/main/LICENSE">{COPY.gpl}</a>
          <div className="preset-switch" role="tablist" aria-label={COPY.sampleDocuments}>
            {PRESETS.map((item) => (
              <button key={item.id} type="button" role="tab" aria-selected={presetId === item.id} onClick={() => loadPreset(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="top-actions">
          <span className={`mode-pill ${mode === 'demo' ? '' : 'live'}`}>
            <span className="dot" />
            <span className="hide-mobile">{mode === 'demo' ? COPY.demoMode : COPY.liveBadge}</span>
            <span className="mobile-only">{mode === 'demo' ? COPY.demoModeShort : COPY.liveAuditShort}</span>
          </span>
          <button type="button" className="btn btn-ghost" onClick={runLive} disabled={loading}>
            {loading ? COPY.auditing : COPY.liveAudit}
          </button>
          <button ref={drawerButtonRef} type="button" className="btn drawer-toggle" onClick={() => setDrawerOpen(true)}>
            BlockSense ({findingCount})
          </button>
          <button
            ref={byokButtonRef}
            type="button"
            className="btn"
            aria-label={COPY.byokToggle}
            aria-expanded={byokOpen}
            aria-controls="byok-panel"
            onClick={() => setByokOpen((open) => !open)}
          >
            <span className="hide-mobile">{COPY.byokToggle}</span>
            <span className="mobile-only">BYOK</span>
          </button>
          <a className="badge" href="https://github.com/frankruizdev/blocksense" aria-label={COPY.github}>{COPY.githubShort}</a>
        </div>
      </header>

      <div className="byok" id="byok-panel" hidden={!byokOpen}>
        <label>
          {COPY.byokToggle}
          <input
            type="password"
            autoComplete="off"
            placeholder={COPY.byokPlaceholder}
            value={byokKey}
            onChange={(event) => setByokKey(event.target.value)}
          />
        </label>
        <p>{COPY.byokHelp}</p>
      </div>

      <div className="preset-row">
        <label htmlFor="preset-select">Preset</label>
        <select id="preset-select" value={presetId} onChange={(event) => loadPreset(event.target.value as PresetId)}>
          {PRESETS.map((item) => (
            <option key={item.id} value={item.id}>{item.label} ({getPreset(item.id).markup ? runStage1(item.markup).blockCount : 0} blocks)</option>
          ))}
        </select>
        <a className="badge" href="https://github.com/frankruizdev/blocksense" aria-label={COPY.github}>GH</a>
      </div>

      <div className="subbar">
        <div className="view-toggle" role="tablist" aria-label="Editor view">
          <button type="button" role="tab" aria-selected={view === 'visual'} onClick={() => setView('visual')}>{COPY.visualEditor}</button>
          <button type="button" role="tab" aria-selected={view === 'markup'} onClick={() => setView('markup')}>{COPY.blockMarkup}</button>
        </div>
        <span>Sample Draft · {presetId}-preset · {stage1.blockCount} blocks parsed</span>
        <span className="hide-mobile">Live AI limit: 5/hr per IP · Optional BYOK supported</span>
      </div>

      <div className="mobile-tabs" role="tablist" aria-label="Workspace">
        <button type="button" role="tab" aria-selected={mobileTab === 'editor'} onClick={() => setMobileTab('editor')}>Editor</button>
        <button type="button" role="tab" aria-selected={mobileTab === 'audit'} onClick={() => setMobileTab('audit')}>BlockSense ({findingCount})</button>
      </div>

      {banner ? <div className="banner" role="status">{banner}</div> : null}
      <div className="visually-hidden" aria-live="polite">{status}</div>

      <div className="workspace">
        <main className={`canvas-pane ${mobileTab === 'editor' ? 'active' : ''}`}>
          <Canvas
            markup={markup}
            title={preset.postTitle}
            category={preset.category}
            presetLabel={preset.label}
            selectedIndex={selectedIndex}
            issues={stage1.issues}
            view={view}
            onMarkupChange={(value) => {
              setMarkup(value);
              setLiveIssues(null);
              setMode('demo');
              if (!value.trim()) setView('markup');
            }}
            onSelect={setSelectedIndex}
          />
        </main>
        {drawerOpen ? <button type="button" className="backdrop open" aria-label="Close BlockSense drawer" onClick={closeDrawer} /> : null}
        <Inspector
          className={inspectorClass}
          summary={summary}
          checks={stage1.checks}
          issues={issues}
          selectedIndex={selectedIndex}
          selectedIssueId={selectedIssueId}
          expandedId={expandedId}
          dismissed={dismissed}
          applied={applied}
          severityFilter={severityFilter}
          categoryFilter={categoryFilter}
          live={mode !== 'demo'}
          empty={emptyMarkup}
          onSeverity={setSeverityFilter}
          onCategory={setCategoryFilter}
          onLocate={locate}
          onExpand={setExpandedId}
          onApply={(issue) => applyIssues([issue])}
          onApplyAll={() => applyIssues(stage2)}
          onDismiss={(id) => setDismissed((prev) => new Set(prev).add(id))}
          onRestore={(id) => setDismissed((prev) => { const next = new Set(prev); next.delete(id); return next; })}
          onUndo={undo}
          onCopy={copyMarkup}
          canUndo={history.length > 0}
        />
      </div>
    </div>
  );
}
