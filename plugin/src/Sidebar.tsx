import { useState } from '@wordpress/element';
import { Button, Notice, PanelBody, Spinner } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { auditBlocks, isAuditResponse, type AuditMode } from './api';
import { applyLocalPatch, replaceBlockMarkup, serializeEditorBlocks } from './patch';
import type { AuditIssue, AuditResponse } from './types';
import './sidebar.css';

export function BlockSenseSidebar() {
  const blocks = useSelect((select) => {
    const store = select('core/block-editor') as { getBlocks: () => Array<{ clientId: string; name: string }> };
    return store.getBlocks();
  }, []);
  const { replaceBlock } = useDispatch('core/block-editor');
  const [result, setResult] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState<string[]>([]);

  async function runAudit(mode: AuditMode = 'demo') {
    setLoading(true);
    setError('');
    try {
      const markup = serializeEditorBlocks(blocks);
      const response = await auditBlocks(markup, mode);
      if (!isAuditResponse(response)) {
        setError('The AI response did not pass block-patch schema validation, so nothing was changed. Stage 1 deterministic findings remain active.');
        return;
      }
      setResult(response);
      setStatus('Audit complete.');
    } catch {
      setError('BlockSense could not reach the audit endpoint. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  function applyIssue(issue: AuditIssue) {
    const markup = serializeEditorBlocks(blocks);
    const replacement = replaceBlockMarkup(blocks, issue.blockIndex, issue.patchedMarkup || issue.originalMarkup);
    setHistory((prev) => [...prev, markup]);
    if (replacement) {
      replacement.nextBlocks.forEach((nextBlock, index) => {
        if (index === 0) replaceBlock(replacement.clientId, nextBlock);
      });
    } else if (issue.patchedMarkup === '') {
      // Empty patched markup means the block should be removed by a later editor action.
    }
    const patched = applyLocalPatch(markup, issue);
    setStatus(`Patch applied to ${issue.blockName}. Stage 1 rules re-ran automatically.`);
    setResult((prev) => prev ? { ...prev, patchedDocument: patched, issues: prev.issues.filter((item) => item.id !== issue.id) } : prev);
  }

  function undo() {
    setStatus('Use the editor undo history to restore the previous block markup.');
    setHistory((prev) => prev.slice(0, -1));
  }

  const summary = result?.summary;
  const issues = result?.issues ?? [];

  return (
    <div className="blocksense-sidebar">
      <PanelBody title="BlockSense" initialOpen>
        <p>Audit the current post and apply diffable block patches.</p>
        <Button variant="primary" onClick={() => runAudit('demo')} disabled={loading}>
          {loading ? 'Auditing blocks…' : 'Run Audit'}
        </Button>
        <Button variant="secondary" onClick={() => runAudit('live-ai')} disabled={loading}>
          Run Live AI Audit
        </Button>
        {loading ? <Spinner /> : null}
        {error ? <Notice status="error" isDismissible={false}>{error}</Notice> : null}
        <div className="bs-status" aria-live="polite">{status}</div>
        {summary ? (
          <div className="bs-summary">
            <div className="bs-stat bs-errors"><strong>{summary.errorCount}</strong>Errors</div>
            <div className="bs-stat bs-warnings"><strong>{summary.warningCount}</strong>Warnings</div>
            <div className="bs-stat bs-passed"><strong>{Math.max(0, summary.blockCount - summary.errorCount - summary.warningCount)}</strong>Passed</div>
          </div>
        ) : null}
        {issues.map((issue) => (
          <article key={issue.id} className="bs-card">
            <strong>{issue.title}</strong>
            <p>Block {issue.blockIndex} · {issue.blockName}</p>
            <p>{issue.explanation}</p>
            <div className="bs-diff">{issue.originalMarkup}{'\n'}→{'\n'}{issue.patchedMarkup || '(remove block)'}</div>
            <div className="bs-actions">
              <Button variant="primary" onClick={() => applyIssue(issue)} disabled={!issue.autoFixable}>Apply Patch</Button>
              <Button variant="secondary" onClick={undo} disabled={history.length === 0}>Undo</Button>
            </div>
          </article>
        ))}
      </PanelBody>
    </div>
  );
}
