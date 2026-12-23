/**
 * B4760 —— 慢瓦片打点（只测阈值判断逻辑的形状；不改限时）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'server/routes/dem_proxy.ts';

describe('B4760 慢瓦片打点', () => {
  it('① 成功但 ≥8s 时 warn（含 tile / ms / 限时）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('B4760');
    expect(s).toMatch(/if \(ms >= 8000\)/);
    expect(s).toContain('瓦片全分辨率读取偏慢');
  });

  it('② 失败也带耗时（区分"慢失败"与"快失败"）', () => {
    expect(fs.readFileSync(P, 'utf8')).toContain('瓦片读取失败 tile=${tileKey} ${Date.now() - __tTile}ms');
  });

  it('③ 反证：限时仍是 20s（本批不动阈值）', () => {
    expect(fs.readFileSync(P, 'utf8')).toContain('const READ_TIMEOUT_MS = 20_000;');
  });
});
