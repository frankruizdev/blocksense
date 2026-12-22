import type { Request } from 'express';

function expandIpv6(ip: string): string[] | null {
  const halves = ip.split('::');
  if (halves.length > 2) {
    return null;
  }

  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  if (halves.length === 1 && left.length !== 8) {
    return null;
  }
  const missing = 8 - left.length - right.length;
  if (missing < 0) {
    return null;
  }
  return [...left, ...Array.from({ length: missing }, () => '0'), ...right].map((part) => part.padStart(4, '0'));
}

export function normalizeClientIp(raw: string | undefined): string {
  if (!raw) {
    return 'unknown';
  }

  let ip = raw.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice('::ffff:'.length);
  }

  if (ip.includes(':')) {
    const expanded = expandIpv6(ip);
    if (!expanded) {
      return ip;
    }
    return `${expanded.slice(0, 4).join(':')}::/64`;
  }

  return ip;
}

export function clientIp(req: Request): string {
  return normalizeClientIp(req.ip || req.socket.remoteAddress);
}
