import { describe, expect, it } from 'vitest';
import { DAILY_GLOBAL_LIMIT, HOURLY_IP_LIMIT, LiveCallRateLimiter } from '../src/rate-limit.js';

describe('LiveCallRateLimiter', () => {
  it('allows five live calls per ip per hour', () => {
    let now = Date.parse('2026-12-22T10:00:00.000Z');
    const limiter = new LiveCallRateLimiter(() => now);
    for (let i = 0; i < HOURLY_IP_LIMIT; i += 1) {
      expect(limiter.consume('1.1.1.1').allowed).toBe(true);
    }
    expect(limiter.snapshot('1.1.1.1').allowed).toBe(false);
    expect(limiter.snapshot('2.2.2.2').allowed).toBe(true);
    now += 60 * 60 * 1000 + 1;
    expect(limiter.snapshot('1.1.1.1').allowed).toBe(true);
  });

  it('caps live calls at forty per day across ips', () => {
    const limiter = new LiveCallRateLimiter(() => Date.parse('2026-12-22T10:00:00.000Z'));
    for (let i = 0; i < DAILY_GLOBAL_LIMIT; i += 1) {
      expect(limiter.consume(`10.0.0.${i}`).allowed).toBe(true);
    }
    expect(limiter.snapshot('10.0.1.1').allowed).toBe(false);
    expect(limiter.remainingDay()).toBe(0);
  });

  it('removes expired ip entries from the hit map', () => {
    let now = Date.parse('2026-12-22T10:00:00.000Z');
    const limiter = new LiveCallRateLimiter(() => now);
    expect(limiter.consume('1.1.1.1').allowed).toBe(true);
    expect(limiter.trackedIpCount()).toBe(1);
    now += 60 * 60 * 1000 + 1;
    limiter.sweepExpired();
    expect(limiter.trackedIpCount()).toBe(0);
  });
});
