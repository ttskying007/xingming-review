import { describe, it, expect } from 'vitest';

describe('Bazi Engine Basic', () => {
  it('should export calculateBazi function', async () => {
    const mod = await import('../../src/engine/bazi/bazi_engine');
    expect(typeof mod.calculateBazi).toBe('function');
  }, 30000);
  
  it('bazi_source_passages should have valid entries', async () => {
    const { BAZI_SOURCE_PASSAGES } = await import('../../src/engine/bazi/bazi_source_passages');
    expect(BAZI_SOURCE_PASSAGES.length).toBeGreaterThan(0);
    for (const passage of BAZI_SOURCE_PASSAGES) {
      expect(passage.id).toBeTruthy();
      expect(passage.text).toBeTruthy();
      expect(passage.source).toBeTruthy();
    }
  });
});
