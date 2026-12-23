/**
 * B1077 永久测试：候选穴位**逐点**排水判读接线锁
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1077 逐穴排水接线', () => {
  it('useYinDerived：drainageByXue（≤25 万格守卫）→ terrainXuePoints[].drainage', () => {
    const s = read('src/components/panels/yin/useYinDerived.ts');
    expect(s).toContain('const drainageByXue = useMemo<(string | null)[]>');
    expect(s).toContain('fullDemData.width * fullDemData.height <= 250000');
    expect(s).toContain('assessSiteDrainage(p.coordinates, dep, grid)?.level ?? null');
    expect(s).toContain('drainage: drainageByXue[i] ?? null,');
  });
  it('VeinListPanel：穴N sub 附「·排水档」', () => {
    const s = read('src/components/panels/yin/VeinListPanel.tsx');
    expect(s).toContain('drainage?: string | null');
    expect(s).toContain("drainage ? `·${(x as { drainage?: string | null }).drainage}` : ''");
  });
  it('红线：advisory-only（判读失败置 null，无评分引用）', () => {
    const s = read('src/components/panels/yin/useYinDerived.ts');
    const i = s.indexOf('B1077：逐穴排水判读');
    const seg = s.slice(i, i + 700);
    expect(seg).toContain('catch');
    expect(seg).not.toMatch(/\bscore\b.*drainage|drainage.*\bscore\b/);
  });
});
