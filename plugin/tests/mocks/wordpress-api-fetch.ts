const apiFetch = vi.fn(async ({ path }: { path: string }) => {
  if (path.endsWith('/audit')) {
    return {
      summary: { score: 70, blockCount: 2, errorCount: 1, warningCount: 0, infoCount: 0, mode: 'live-ai' },
      issues: [{
        id: 'missing-alt-2',
        blockIndex: 2,
        blockName: 'core/image',
        severity: 'error',
        category: 'accessibility',
        rule: 'missing-alt',
        title: 'Add descriptive alt text to image',
        explanation: 'Add alt text.',
        originalMarkup: '<!-- wp:image -->\n<figure><img src="x.jpg" alt=""/></figure>\n<!-- /wp:image -->',
        patchedMarkup: '<!-- wp:image -->\n<figure><img src="x.jpg" alt="Product photo"/></figure>\n<!-- /wp:image -->',
        autoFixable: true,
        source: 'claude-haiku',
      }],
      patchedDocument: 'patched',
    };
  }
  return { patchedDocument: 'patched', appliedCount: 1 };
});

export default apiFetch;
