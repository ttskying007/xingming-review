/**
 * B4728 —— 2D 探针必须记录"取数条件"（降级/DEM 源/有效分辨率），
 * 否则 `水系 0 / 道路 0` 看不出是"这块地没有"还是"这次没取到"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4728 2D 探针取数条件留档', () => {
  it('① 证据里带 dataQuality 六项（含 osmFailedParts / 有效分辨率）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('dataQuality: {');
    for (const k of ['osmDegraded', 'osmDegradedDetail', 'osmFailedParts', 'demSource', 'demSynthetic', 'demEffectiveResolutionM']) {
      expect(s).toContain(k);
    }
  });

  it('② DEM 源必须读 metadata.source（不是 det.dem.source）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('det.dem?.metadata?.source');
    expect(s).not.toContain('det.dem?.source ??');
  });
});
