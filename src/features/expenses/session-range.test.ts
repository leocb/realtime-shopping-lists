import { describe, expect, it } from 'vitest';
import type { ExpenseReport } from './types';
import {
  formatSessionTitle,
  orderSession,
  sessionClosures,
  sessionHasReport,
} from './session-range';

function report(startedAt: Date, endedAt: Date | null = startedAt): ExpenseReport {
  return {
    sessionStart: { toMillis: () => startedAt.getTime() },
    sessionEnd: endedAt ? { toMillis: () => endedAt.getTime() } : null,
  } as ExpenseReport;
}

describe('orderSession', () => {
  it('keeps an ordered range unchanged', () => {
    expect(orderSession(1000, 2000)).toEqual({ start: 1000, end: 2000 });
  });

  it('repairs reports saved with the newest purchase as the start', () => {
    expect(orderSession(2000, 1000)).toEqual({ start: 1000, end: 2000 });
  });
});

describe('sessionHasReport', () => {
  const session = {
    startAt: new Date(2026, 11, 9, 12, 41),
    endAt: new Date(2026, 11, 9, 13, 0),
  };

  it('treats a session with a report inside its window as priced', () => {
    expect(sessionHasReport(report(new Date(2026, 11, 9, 12, 50)), session)).toBe(true);
  });

  it('does not count a report from another session', () => {
    expect(sessionHasReport(report(new Date(2026, 11, 10, 12, 50)), session)).toBe(false);
  });

  it('reads reports saved with the newest purchase as the start', () => {
    expect(
      sessionHasReport(
        report(new Date(2026, 11, 9, 13, 2), new Date(2026, 11, 9, 12, 45)),
        session,
      ),
    ).toBe(true);
  });
});

describe('sessionClosures', () => {
  const stamp = (date: Date) => ({ toMillis: () => date.getTime() });

  function timedReport(input: { createdAt?: Date; start?: Date; end?: Date }): ExpenseReport {
    return {
      sessionStart: input.start ? stamp(input.start) : null,
      sessionEnd: input.end ? stamp(input.end) : null,
      createdAt: input.createdAt ? stamp(input.createdAt) : null,
    } as ExpenseReport;
  }

  it('closes a session at the moment the report was saved', () => {
    const savedAt = new Date(2026, 11, 9, 12, 55);
    const report = timedReport({
      createdAt: savedAt,
      start: new Date(2026, 11, 9, 12, 30),
      end: new Date(2026, 11, 9, 12, 50),
    });

    expect(sessionClosures([report])).toEqual([savedAt.getTime()]);
  });

  it('falls back to the session end when the report has no creation time', () => {
    const end = new Date(2026, 11, 9, 12, 50);
    const report = timedReport({
      start: new Date(2026, 11, 9, 12, 30),
      end,
    });

    expect(sessionClosures([report])).toEqual([end.getTime()]);
  });

  it('ignores reports without any usable timestamp', () => {
    expect(sessionClosures([timedReport({})])).toEqual([]);
  });
});

describe('formatSessionTitle', () => {
  const now = new Date(2026, 11, 10);

  it('shows the localized day and month for a single session in the current year', () => {
    expect(
      formatSessionTitle(
        new Date(2026, 11, 9, 12, 41),
        new Date(2026, 11, 9, 12, 41),
        1,
        'pt-BR',
        now,
      ),
    ).toBe('9 de dezembro');
    expect(
      formatSessionTitle(
        new Date(2026, 11, 9, 12, 41),
        new Date(2026, 11, 9, 12, 41),
        1,
        'en-US',
        now,
      ),
    ).toBe('December 9');
  });

  it('adds the initial time when the same day has more than one session', () => {
    expect(
      formatSessionTitle(
        new Date(2026, 11, 9, 12, 41),
        new Date(2026, 11, 9, 12, 50),
        2,
        'pt-BR',
        now,
      ),
    ).toBe('9 de dezembro 12:41');
  });

  it('adds the year for a session outside the current year', () => {
    expect(
      formatSessionTitle(
        new Date(2025, 11, 9, 12, 41),
        new Date(2025, 11, 9, 12, 50),
        2,
        'pt-BR',
        now,
      ),
    ).toBe('9 de dezembro de 2025 12:41');
  });

  it('shows a localized date range for a session that crosses days', () => {
    expect(
      formatSessionTitle(
        new Date(2026, 11, 9, 23, 30),
        new Date(2026, 11, 10, 0, 40),
        1,
        'pt-BR',
        now,
      ),
    ).toBe('9 de dezembro - 10 de dezembro');
    expect(
      formatSessionTitle(
        new Date(2025, 11, 31, 23, 30),
        new Date(2026, 0, 1, 0, 40),
        1,
        'pt-BR',
        now,
      ),
    ).toBe('31 de dezembro de 2025 - 1 de janeiro');
  });
});
