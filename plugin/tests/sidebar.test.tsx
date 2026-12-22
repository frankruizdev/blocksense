import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BlockSenseSidebar } from '../src/Sidebar';
import { replaceBlock } from './mocks/wordpress-data';
import apiFetch from './mocks/wordpress-api-fetch';
import { applyLocalPatch, replaceBlockMarkup } from '../src/patch';
import { auditBlocks } from '../src/api';

describe('plugin sidebar', () => {
  it('audits live blocks in demo mode by default and applies a patch through replaceBlock', async () => {
    const user = userEvent.setup();
    render(<BlockSenseSidebar />);
    await user.click(screen.getByRole('button', { name: 'Run Audit' }));
    await waitFor(() => expect(screen.getByText('Add descriptive alt text to image')).toBeInTheDocument());
    expect(apiFetch).toHaveBeenCalledWith(expect.objectContaining({
      path: '/blocksense/v1/audit',
      method: 'POST',
      data: expect.objectContaining({ mode: 'demo' }),
    }));
    await user.click(screen.getByRole('button', { name: 'Apply Patch' }));
    expect(replaceBlock).toHaveBeenCalled();
    expect(screen.getByText(/Patch applied to core\/image/)).toBeInTheDocument();
  });

  it('runs a live ai audit only when the live button is clicked', async () => {
    const user = userEvent.setup();
    render(<BlockSenseSidebar />);
    await user.click(screen.getByRole('button', { name: 'Run Live AI Audit' }));
    await waitFor(() => expect(screen.getByText('Add descriptive alt text to image')).toBeInTheDocument());
    expect(apiFetch).toHaveBeenCalledWith(expect.objectContaining({
      path: '/blocksense/v1/audit',
      method: 'POST',
      data: expect.objectContaining({ mode: 'live-ai' }),
    }));
  });

  it('defaults auditBlocks to demo mode', async () => {
    await auditBlocks('<!-- wp:paragraph --><p>Hi</p><!-- /wp:paragraph -->');
    expect(apiFetch).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ mode: 'demo' }),
    }));
  });

  it('maps a block index to a client id and patches markup locally', () => {
    const mapped = replaceBlockMarkup([{ clientId: 'a' }, { clientId: 'b' }], 2, '<!-- wp:image --><figure></figure><!-- /wp:image -->');
    expect(mapped?.clientId).toBe('b');
    const next = applyLocalPatch('aaa OLD bbb', {
      id: '1',
      blockIndex: 1,
      blockName: 'core/image',
      severity: 'error',
      category: 'accessibility',
      rule: 'missing-alt',
      title: 't',
      explanation: 'e',
      originalMarkup: 'OLD',
      patchedMarkup: 'NEW',
      autoFixable: true,
      source: 'deterministic',
    });
    expect(next).toBe('aaa NEW bbb');
  });
});
