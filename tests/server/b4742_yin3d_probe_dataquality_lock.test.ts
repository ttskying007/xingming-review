/**
 * B4742 —— 3D 探针也要留档取数条件（与 2D B4728 对齐）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/probe_yin3d_layer_stats.mjs';

describe('B4742 3D 探针 dataQuality', () => {
  it('① 旁听响应并写进证据（六字段；DEM 源读 metadata.source）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('let dataQuality = null;');
    expect(s).toContain('osmDegradedDetail');
    expect(s).toContain('osmFailedParts');
    expect(s).toContain('det.dem?.metadata?.source');
    expect(s).toMatch(/const out = \{[^}]*dataQuality[^}]*\};/);
  });

  it('①b stdout 汇总行也要带 dataQuality（只写文件会看不到）', () => {
    const s = fs.readFileSync(P, 'utf8');
    const i = s.indexOf('console.log(JSON.stringify({');
    const seg = s.slice(i, i + 600);
    expect(seg).toContain('dataQuality');
  });

  it('② 必须是旁听（不改 body/不 fulfill），否则会干扰注入路径', () => {
    const s = fs.readFileSync(P, 'utf8');
    const i = s.indexOf('let dataQuality = null;');
    const seg = s.slice(i, s.indexOf('if (process.env.PROBE_INJECT_KAIZHANG', i));
    expect(seg).not.toContain('route.fulfill');
    expect(seg).not.toContain('route.fetch');
  });
});
