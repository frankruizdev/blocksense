import apiFetch from '@wordpress/api-fetch';
import type { AuditResponse, PatchApplyResponse } from './types';

export type AuditMode = 'demo' | 'live-ai';

export async function auditBlocks(markup: string, mode: AuditMode = 'demo'): Promise<AuditResponse> {
  return apiFetch<AuditResponse>({
    path: '/blocksense/v1/audit',
    method: 'POST',
    data: { markup, mode },
  });
}

export async function applyRemotePatch(markup: string, issueIds: string[]): Promise<PatchApplyResponse> {
  return apiFetch<PatchApplyResponse>({
    path: '/blocksense/v1/patch',
    method: 'POST',
    data: { markup, issueIds },
  });
}

export function isAuditResponse(value: unknown): value is AuditResponse {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return Boolean(record.summary) && Array.isArray(record.issues) && typeof record.patchedDocument === 'string';
}
