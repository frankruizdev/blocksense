import type { AuditRequest, AuditResponse, PatchApplyRequest, PatchApplyResponse } from '@shared/types';
import { isAuditResponse, runDemoAudit } from './demo';
import { applyPatchByIds } from './patch';
import { runStage1 } from './rules';

export class AuditClientError extends Error {
  status: number;
  code: 'rate-limit' | 'invalid-schema' | 'network' | 'server';

  constructor(message: string, status: number, code: AuditClientError['code']) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function auditMarkup(
  request: AuditRequest,
  apiKey?: string,
): Promise<AuditResponse> {
  if (request.mode === 'demo') {
    return runDemoAudit(request.markup);
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['X-Anthropic-Api-Key'] = apiKey;

  let response: Response;
  try {
    response = await fetch('/api/audit', {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    });
  } catch {
    throw new AuditClientError('Network error while running the live audit.', 0, 'network');
  }

  if (response.status === 429) {
    throw new AuditClientError('Demo live-AI limit reached.', 429, 'rate-limit');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new AuditClientError('Live audit failed.', response.status, 'server');
    }
    throw new AuditClientError('The AI response did not pass block-patch schema validation.', response.status, 'invalid-schema');
  }

  if (!response.ok) {
    throw new AuditClientError('Live audit failed.', response.status, 'server');
  }
  if (!isAuditResponse(payload)) {
    throw new AuditClientError('The AI response did not pass block-patch schema validation.', response.status, 'invalid-schema');
  }
  return payload;
}

export async function applyRemotePatches(
  request: PatchApplyRequest,
  issuesForLocal: Parameters<typeof applyPatchByIds>[1],
): Promise<PatchApplyResponse> {
  try {
    const response = await fetch('/api/patch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (response.ok) {
      const payload = (await response.json()) as PatchApplyResponse;
      if (typeof payload.patchedDocument === 'string' && typeof payload.appliedCount === 'number') {
        return payload;
      }
    }
  } catch {
    // Fall back to the local deterministic patcher when the sandbox server is offline.
  }
  return applyPatchByIds(request.markup, issuesForLocal, request.issueIds);
}

export function localStage1(markup: string) {
  return runStage1(markup);
}
