export const HOURLY_IP_LIMIT = 5;
export const DAILY_GLOBAL_LIMIT = 40;
const HOUR_MS = 60 * 60 * 1000;

export interface RateLimitSnapshot {
  allowed: boolean;
  remainingHour: number;
  remainingDay: number;
}

export class LiveCallRateLimiter {
  private readonly ipHits = new Map<string, number[]>();
  private dayKey = '';
  private dayCount = 0;

  constructor(private readonly now: () => number = () => Date.now()) {}

  private currentDayKey(timestamp: number): string {
    return new Date(timestamp).toISOString().slice(0, 10);
  }

  private prune(ip: string, timestamp: number): number[] {
    const hits = (this.ipHits.get(ip) ?? []).filter((hit) => timestamp - hit < HOUR_MS);
    this.ipHits.set(ip, hits);
    return hits;
  }

  snapshot(ip: string): RateLimitSnapshot {
    const timestamp = this.now();
    const dayKey = this.currentDayKey(timestamp);
    if (dayKey !== this.dayKey) {
      this.dayKey = dayKey;
      this.dayCount = 0;
    }
    const hits = this.prune(ip, timestamp);
    const remainingHour = Math.max(0, HOURLY_IP_LIMIT - hits.length);
    const remainingDay = Math.max(0, DAILY_GLOBAL_LIMIT - this.dayCount);
    return {
      allowed: remainingHour > 0 && remainingDay > 0,
      remainingHour,
      remainingDay,
    };
  }

  consume(ip: string): RateLimitSnapshot {
    const current = this.snapshot(ip);
    if (!current.allowed) {
      return current;
    }
    const timestamp = this.now();
    const hits = this.prune(ip, timestamp);
    hits.push(timestamp);
    this.ipHits.set(ip, hits);
    this.dayCount += 1;
    const next = this.snapshot(ip);
    return {
      allowed: true,
      remainingHour: next.remainingHour,
      remainingDay: next.remainingDay,
    };
  }

  remainingDay(): number {
    return this.snapshot('health').remainingDay;
  }
}
