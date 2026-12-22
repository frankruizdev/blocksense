import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveStaticDir } from '../src/app.js';
import { withServer } from './helpers.js';

const sandboxRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const expectedDist = path.join(sandboxRoot, 'dist');

function writeFixtureDist(dir: string): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>BlockSense</title><h1>BlockSense</h1>');
  writeFileSync(path.join(dir, 'app.js'), 'console.log("blocksense");');
}

describe('static sandbox assets', () => {
  it('resolves the default static directory to sandbox/dist', () => {
    expect(resolveStaticDir()).toBe(expectedDist);
    expect(resolveStaticDir(path.join(sandboxRoot, 'server/src'))).toBe(expectedDist);
    expect(resolveStaticDir(path.join(sandboxRoot, 'server/dist/server/src'))).toBe(expectedDist);
  });

  it('serves index.html from an explicit staticDir', async () => {
    const staticDir = mkdtempSync(path.join(tmpdir(), 'blocksense-dist-'));
    writeFixtureDist(staticDir);
    await withServer({ staticDir }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/`);
      const body = await response.text();
      expect(response.status).toBe(200);
      expect(body).toContain('BlockSense');
    });
  });

  it('serves index.html from the default resolver when dist exists', async () => {
    const staticDir = resolveStaticDir();
    const indexPath = path.join(staticDir, 'index.html');
    const appPath = path.join(staticDir, 'app.js');
    const previousIndex = existsSync(indexPath) ? readFileSync(indexPath) : null;
    const previousApp = existsSync(appPath) ? readFileSync(appPath) : null;
    writeFixtureDist(staticDir);
    try {
      await withServer({}, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/`);
        const body = await response.text();
        expect(response.status).toBe(200);
        expect(body).toContain('BlockSense');
      });
    } finally {
      if (previousIndex) {
        writeFileSync(indexPath, previousIndex);
      } else if (existsSync(indexPath)) {
        rmSync(indexPath);
      }
      if (previousApp) {
        writeFileSync(appPath, previousApp);
      } else if (existsSync(appPath)) {
        rmSync(appPath);
      }
    }
  });

  it('serves static assets even when Origin is not on the api allowlist', async () => {
    const staticDir = mkdtempSync(path.join(tmpdir(), 'blocksense-dist-'));
    writeFixtureDist(staticDir);
    await withServer({ staticDir, nodeEnv: 'production' }, async (baseUrl) => {
      const page = await fetch(`${baseUrl}/`, {
        headers: { Origin: 'http://cdn.example:4173' },
      });
      const script = await fetch(`${baseUrl}/app.js`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      expect(page.status).toBe(200);
      expect(script.status).toBe(200);
      expect(await script.text()).toContain('blocksense');
    });
  });

  it('allows same-origin api health checks in production', async () => {
    await withServer({ nodeEnv: 'production' }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: baseUrl },
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.status).toBe('ok');
    });
  });

  it('rejects cross-origin api health checks from unlisted origins in production', async () => {
    await withServer({ nodeEnv: 'production' }, async (baseUrl) => {
      const localhost = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      const custom = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example' },
      });
      expect(localhost.status).toBe(403);
      expect(custom.status).toBe(403);
    });
  });
});
