import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Source Verification Consistency', () => {
  it('rule_base VERIFIED_RULES should have valid sourceVerification', async () => {
    const { VERIFIED_RULES } = await import('../../src/engine/rule_base');
    for (const rule of VERIFIED_RULES) {
      expect(['paraphrased', 'inferred', 'verified_original', 'modern_composition']).toContain(rule.sourceVerification);
    }
  });
  
  it('expansion_rules should not have verified_original', async () => {
    const { EXPANSION_RULES } = await import('../../src/engine/expansion_rules');
    for (const rule of EXPANSION_RULES) {
      if (rule && typeof rule === 'object' && 'sourceVerification' in rule) {
        expect(rule.sourceVerification).not.toBe('verified_original');
      }
    }
  });
  
  it('star_palace_rules should use systematic_extrapolation', async () => {
    const { STAR_PALACE_PASSAGE_RULES } = await import('../../src/engine/star_palace_rules');
    for (const rule of STAR_PALACE_PASSAGE_RULES) {
      expect(rule.sourceVerification).toBe('systematic_extrapolation');
    }
  });

  it('bazi_readings should not contain bare "verified" tag', async () => {
    const { BAZI_READINGS } = await import('../../src/engine/bazi/bazi_readings');
    for (const reading of BAZI_READINGS) {
      if (reading && typeof reading === 'object' && 'sourceVerification' in reading) {
        // Must NOT be the bare string 'verified' — 'verified_original' and 'verified_paraphrase' are fine
        expect((reading as any).sourceVerification).not.toBe('verified');
      }
    }
  });

  it('bazi_shishen_distribution should not contain "verified" or "paraphrased" tags', async () => {
    const mod = await import('../../src/engine/bazi/bazi_shishen_distribution');
    // Find all exported arrays/objects that contain sourceVerification
    for (const [key, exported] of Object.entries(mod)) {
      if (Array.isArray(exported)) {
        for (const entry of exported) {
          if (entry && typeof entry === 'object' && 'sourceVerification' in entry) {
            expect((entry as any).sourceVerification).not.toBe('verified');
            expect((entry as any).sourceVerification).not.toBe('paraphrased');
          }
        }
      }
    }
  });

  it('all engine sourceVerification values should be within SCORABLE_VERIFICATIONS or known non-scorable set', async () => {
    const { SCORABLE_VERIFICATIONS } = await import('../../src/engine/types');
    const NON_SCORABLE_ALLOWED = new Set([
      'systematic_extrapolation',
      'developer_note',
      'ai_generated',
      'modern_composition',
      'unverified',
      'traditional',
    ]);
    const ALL_VALID = new Set([...SCORABLE_VERIFICATIONS, ...NON_SCORABLE_ALLOWED]);

    // Check rule_base
    const { VERIFIED_RULES } = await import('../../src/engine/rule_base');
    for (const rule of VERIFIED_RULES) {
      expect(ALL_VALID.has(rule.sourceVerification)).toBe(true);
    }

    // Check expansion_rules
    const { EXPANSION_RULES } = await import('../../src/engine/expansion_rules');
    for (const rule of EXPANSION_RULES) {
      if (rule && typeof rule === 'object' && 'sourceVerification' in rule) {
        expect(ALL_VALID.has((rule as any).sourceVerification)).toBe(true);
      }
    }

    // Check star_palace_rules
    const { STAR_PALACE_PASSAGE_RULES } = await import('../../src/engine/star_palace_rules');
    for (const rule of STAR_PALACE_PASSAGE_RULES) {
      expect(ALL_VALID.has(rule.sourceVerification)).toBe(true);
    }
  });
});
