import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Ziwei Engine', () => {
  it('should export STAR_READINGS with valid entries', async () => {
    const { STAR_READINGS } = await import('../../src/engine/ziwei/ziwei_readings');
    expect(STAR_READINGS.length).toBeGreaterThan(0);
    for (const reading of STAR_READINGS) {
      expect(reading.star).toBeTruthy();
      expect(reading.brightness).toBeTruthy();
    }
  });

  it('FULL_BOOK_READINGS should cover 14 main stars × 12 palaces + aux + sha = 312', async () => {
    const { FULL_BOOK_READINGS } = await import('../../src/engine/ziwei/ziwei_readings');
    // 14 main stars × 12 palaces = 168
    // + 6 aux × 12 = 72
    // + 6 sha × 12 = 72
    // total = 312
    expect(FULL_BOOK_READINGS.length).toBe(312);
    for (const reading of FULL_BOOK_READINGS) {
      expect(reading.originalText).toBeTruthy();
      expect(reading.sourceVerification).toBeTruthy();
    }
  });

  it('all FULL_BOOK_READINGS should have originalText', async () => {
    const { FULL_BOOK_READINGS } = await import('../../src/engine/ziwei/ziwei_readings');
    const withoutOriginal = FULL_BOOK_READINGS.filter(r => !r.originalText);
    expect(withoutOriginal.length).toBe(0);
  });
});
