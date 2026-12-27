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

  it('keeps the markup editor visible and shows a neutral score when markup is cleared', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('tab', { name: 'Block Markup' }));
    const editor = screen.getByRole('textbox', { name: 'Gutenberg block markup' });
    await user.clear(editor);
    expect(screen.getByRole('textbox', { name: 'Gutenberg block markup' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Gutenberg block markup' })).toHaveValue('');
    expect(screen.getByText(/Score —/)).toBeInTheDocument();
    expect(screen.getAllByText('Paste Gutenberg block markup or pick a preset').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Score 100/)).not.toBeInTheDocument();
    expect(screen.getByText('0', { selector: '.stat.errors strong' })).toBeInTheDocument();
  });

  it('notes remaining manual findings after applying all safe patches', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('tab', { name: 'Landing Page' }));
    await user.click(screen.getByRole('button', { name: 'Apply All Safe Patches' }));
    expect(screen.getByText('Safe patches applied. Some findings still need a manual fix.')).toBeInTheDocument();
    expect(screen.queryByText('All suggested patches applied. Your block markup is clean and valid.')).not.toBeInTheDocument();
  });

  it('shows a filter miss message instead of a clean-document message', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Suggestion' }));
    expect(screen.getByText('No issues match this filter')).toBeInTheDocument();
    expect(screen.queryByText(/No issues found/)).not.toBeInTheDocument();
  });
});

function setViewport(width: number, height = 1024) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

describe('tablet drawer focus', () => {
  beforeEach(() => {
    setViewport(768, 1024);
    localStorage.clear();
    sessionStorage.clear();
  });

  it('moves focus into the drawer, traps Tab, and restores the toggle on Escape', async () => {
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('button', { name: /BlockSense \(\d+\)/ });
    await user.click(toggle);

    const drawer = document.getElementById('blocksense-sidebar');
    expect(drawer).not.toBeNull();
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    expect(drawer?.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(toggle);

    for (let i = 0; i < 40; i += 1) {
      await user.tab();
      expect(drawer?.contains(document.activeElement)).toBe(true);
    }
    await user.tab({ shift: true });
    expect(drawer?.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(drawer).not.toHaveClass('open');
    expect(toggle).toHaveFocus();
  });

  it('returns focus to the toggle after a backdrop click and still closes on Locate', async () => {
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('button', { name: /BlockSense \(\d+\)/ });

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Close BlockSense drawer' }));
    expect(toggle).toHaveFocus();

    await user.click(toggle);
    await user.click(screen.getAllByRole('button', { name: 'Locate' })[0]);
    expect(document.getElementById('blocksense-sidebar')).not.toHaveClass('open');
  });
});

describe('BYOK panel', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('exposes aria-expanded and aria-controls, and Escape restores the toggle', async () => {
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('button', { name: 'Use your own Anthropic API key' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'byok-panel');
    expect(document.getElementById('byok-panel')).toHaveAttribute('hidden');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('byok-panel')).not.toHaveAttribute('hidden');

    await user.type(screen.getByPlaceholderText('sk-ant-...'), 'sk-ant-test-key');
    expect(screen.getByPlaceholderText('sk-ant-...')).toHaveValue('sk-ant-test-key');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('');

    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('byok-panel')).toHaveAttribute('hidden');
    expect(toggle).toHaveFocus();
  });
});
