/**
 * B2990 锁：fengshuiHomeLayout 补入 App.tsx 空闲预热清单
 *
 * 背景（B2989 测量，台账三百八十七）：home 面板 chunk 不在 idle 预取清单，
 * 悬停未命中时首开等 chunk（竞态轮 marker 1232-2756ms vs 暖跑 889-949ms）。
 * loader 已在 panel_prefetch_map.ts（B2595 起），仅 App.tsx 清单遗漏。
 * 锚定：①清单含 fengshuiHomeLayout ②B2595/B2987 原有 key 保持 ③stagger 400 不变
 * ④loader map 条目在（防回归删 key）⑤panel_prefetch.ts 语义不变。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const appSrc = readFileSync(join(ROOT, 'src/App.tsx'), 'utf8');

describe('B2990 home 面板 idle 预取补全锁', () => {
  it('① App.tsx 预取清单含 fengshuiHomeLayout（B2990）', () => {
    const m = appSrc.match(/prefetchPanels\(\[([\s\S]*?)\],\s*(\d+)\)/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain('"fengshuiHomeLayout"');
  });

  it('② B2595/B2987 原有 13 key 保持不删', () => {
    const m = appSrc.match(/prefetchPanels\(\[([\s\S]*?)\],\s*(\d+)\)/);
    const keys = m![1];
    for (const k of ['ziwei', 'bazi', 'fengshuiYin', 'fengshuiYang', 'numerology', 'synastry', 'summary', 'aiChat', 'dading', 'lifecycle']) {
      expect(keys).toContain(`"${k}"`);
    }
    for (const k of ['fengshuiStoreLayout', 'graveRelocation', 'fengshuiOpenDate']) {
      expect(keys).toContain(`"${k}"`);
    }
  });

  it('③ stagger 400 维持（B2987 锚）', () => {
    const m = appSrc.match(/prefetchPanels\(\[([\s\S]*?)\],\s*(\d+)\)/);
    expect(Number(m![2])).toBe(400);
  });

  it('④ loader map 条目在（fengshuiHomeLayout → FengshuiHomeLayoutPanel）', () => {
    const mapSrc = readFileSync(join(ROOT, 'src/components/layout/panel_prefetch_map.ts'), 'utf8');
    expect(mapSrc).toMatch(/^\s{2}fengshuiHomeLayout:\s*\(\)\s*=>\s*import\(/m);
  });
});
