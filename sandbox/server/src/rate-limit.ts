export const HOURLY_IP_LIMIT = 5;
export const DAILY_GLOBAL_LIMIT = 40;
export const BYOK_HOURLY_IP_LIMIT = 20;
const HOUR_MS = 60 * 60 * 1000;
const SWEEP_MS = 5 * 60 * 1000;

export interface RateLimitResult {
  allowed: boolean;
  hourlyRemaining: number;
  dailyRemaining: number;
  retryAfterSeconds: number;
  remainingHour: number;
  remainingDay: number;
}

export interface RateLimiterOptions {
  hourlyLimit?: number;
  dailyLimit?: number | null;
}

export class LiveCallRateLimiter {
  private readonly ipHits = new Map<string, number[]>();
  private readonly hourlyLimit: number;
  private readonly dailyLimit: number | null;
  private dayKey = '';
  private dayCount = 0;
  private lastSweep = 0;

  constructor(
    private readonly now: () => number = () => Date.now(),
    options: RateLimiterOptions = {},
  ) {
    this.hourlyLimit = options.hourlyLimit ?? HOURLY_IP_LIMIT;
    this.dailyLimit = options.dailyLimit === undefined ? DAILY_GLOBAL_LIMIT : options.dailyLimit;
  }

  private currentDayKey(timestamp: number): string {
    return new Date(timestamp).toISOString().slice(0, 10);
  }

  private rollDay(timestamp: number): void {
    const dayKey = this.currentDayKey(timestamp);
    if (dayKey !== this.dayKey) {
      this.dayKey = dayKey;
      this.dayCount = 0;
    }
  }

  private prune(ip: string, timestamp: number): number[] {
    const hits = (this.ipHits.get(ip) ?? []).filter((hit) => timestamp - hit < HOUR_MS);
    if (hits.length === 0) {
      this.ipHits.delete(ip);
      return [];
    }
    this.ipHits.set(ip, hits);
    return hits;
  }

  sweepExpired(): void {
    const timestamp = this.now();
    for (const ip of [...this.ipHits.keys()]) {
      this.prune(ip, timestamp);
    }
    this.lastSweep = timestamp;
  }

  private maybeSweep(timestamp: number): void {
    if (timestamp - this.lastSweep >= SWEEP_MS) {
      this.sweepExpired();
    }
  }

  trackedIpCount(): number {
    return this.ipHits.size;
  }

  private dailyRemaining(): number {
    if (this.dailyLimit === null) {
      return this.hourlyLimit;
    }
    return Math.max(0, this.dailyLimit - this.dayCount);
  }

  private retryAfterSeconds(hits: number[], timestamp: number, hourlyBlocked: boolean, dailyBlocked: boolean): number {
    if (hourlyBlocked && hits.length > 0) {
      const oldest = hits[0] ?? timestamp;
      return Math.max(1, Math.ceil((oldest + HOUR_MS - timestamp) / 1000));
    }
    if (dailyBlocked) {
      const nextDay = Date.parse(`${this.currentDayKey(timestamp)}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
      return Math.max(1, Math.ceil((nextDay - timestamp) / 1000));
    }
    return 1;
  }

  snapshot(ip: string): RateLimitResult {
    const timestamp = this.now();
    this.maybeSweep(timestamp);
    this.rollDay(timestamp);
    const hits = this.prune(ip, timestamp);
    const hourlyRemaining = Math.max(0, this.hourlyLimit - hits.length);
    const dailyRemaining = this.dailyRemaining();
    const allowed = hourlyRemaining > 0 && (this.dailyLimit === null || dailyRemaining > 0);
    return {
      allowed,
      hourlyRemaining,
      dailyRemaining,
      remainingHour: hourlyRemaining,
      remainingDay: dailyRemaining,
      retryAfterSeconds: allowed ? 0 : this.retryAfterSeconds(hits, timestamp, hourlyRemaining <= 0, dailyRemaining <= 0),
    };
  }

  consume(ip: string): RateLimitResult {
    const timestamp = this.now();
    this.maybeSweep(timestamp);
    this.rollDay(timestamp);
    const hits = this.prune(ip, timestamp);
    const hourlyRemaining = Math.max(0, this.hourlyLimit - hits.length);
    const dailyRemaining = this.dailyRemaining();
    const hourlyBlocked = hourlyRemaining <= 0;
    const dailyBlocked = this.dailyLimit !== null && dailyRemaining <= 0;

    if (hourlyBlocked || dailyBlocked) {
      return {
        allowed: false,
        hourlyRemaining,
        dailyRemaining,
        remainingHour: hourlyRemaining,
        remainingDay: dailyRemaining,
        retryAfterSeconds: this.retryAfterSeconds(hits, timestamp, hourlyBlocked, dailyBlocked),
      };
    }

    hits.push(timestamp);
    this.ipHits.set(ip, hits);
    if (this.dailyLimit !== null) {
      this.dayCount += 1;
    }

    const nextHourly = hourlyRemaining - 1;
    const nextDaily = this.dailyLimit === null ? dailyRemaining : Math.max(0, dailyRemaining - 1);
    return {
      allowed: true,
      hourlyRemaining: nextHourly,
      dailyRemaining: nextDaily,
      remainingHour: nextHourly,
      remainingDay: nextDaily,
      retryAfterSeconds: 0,
    };
  }

  remainingDay(): number {
    this.rollDay(this.now());
    return this.dailyRemaining();
  }
}

export function createByokRateLimiter(now: () => number = () => Date.now()): LiveCallRateLimiter {
  return new LiveCallRateLimiter(now, { hourlyLimit: BYOK_HOURLY_IP_LIMIT, dailyLimit: null });
}
