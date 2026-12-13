import type { Clock } from '../../src/lib/clock.js';

export class FakeClock implements Clock {
  private current: Date;

  constructor(initial: Date | string = '2026-12-20T10:00:00.000Z') {
    this.current = new Date(initial);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(next: Date | string): void {
    this.current = new Date(next);
  }

  advanceMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
