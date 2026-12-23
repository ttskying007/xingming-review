import { describe, it, expect } from 'vitest';
import { SCORABLE_VERIFICATIONS } from '../../src/engine/types';

describe('SCORABLE_VERIFICATIONS', () => {
  it('should include paraphrased', () => {
    expect(SCORABLE_VERIFICATIONS.has('paraphrased')).toBe(true);
  });
  
  it('should include inferred', () => {
    expect(SCORABLE_VERIFICATIONS.has('inferred')).toBe(true);
  });
  
  it('should include verified_paraphrase', () => {
    expect(SCORABLE_VERIFICATIONS.has('verified_paraphrase')).toBe(true);
  });
  
  it('should include verified_original', () => {
    expect(SCORABLE_VERIFICATIONS.has('verified_original')).toBe(true);
  });
  
  it('should exclude systematic_extrapolation', () => {
    expect(SCORABLE_VERIFICATIONS.has('systematic_extrapolation')).toBe(false);
  });
  
  it('should exclude developer_note', () => {
    expect(SCORABLE_VERIFICATIONS.has('developer_note')).toBe(false);
  });
});
