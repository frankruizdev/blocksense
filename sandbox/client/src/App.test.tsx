import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('sandbox ui', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('loads the blog preset in instant demo mode with stage 1 findings', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /BlockSense/ })).toBeInTheDocument();
    expect(screen.getByText('Instant Demo Mode · $0')).toBeInTheDocument();
    expect(screen.getAllByText('Missing image alt text').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Skipped heading level/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Run Live AI Audit' })).toBeInTheDocument();
  });

  it('applies a patch and undoes it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Apply Patch' }));
    expect(screen.getByText(/Patch applied to core\/image/)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
    expect(screen.getAllByText('Missing image alt text').length).toBeGreaterThan(0);
  });

  it('keeps the BYOK key in memory and never writes web storage', async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Use your own Anthropic API key' }));
    await user.type(screen.getByPlaceholderText('sk-ant-...'), 'sk-ant-test-key');
    expect(screen.getByPlaceholderText('sk-ant-...')).toHaveValue('sk-ant-test-key');
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('does not call the live audit endpoint on load or preset switch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('tab', { name: 'Landing Page' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
