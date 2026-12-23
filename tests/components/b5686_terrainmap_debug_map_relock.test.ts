/**
 * B5686（五视图实机探针抓到的真问题）—— `__yin2dDebug.map` 的**多实例仲裁**在
 * TerrainMap 重新挂载后不让位：旧 map 已脱离文档，新 map 面积相等 ⇒ `>` 不成立 ⇒
 * 钩子一直指着死 map（探针读到 `mapIsAttached:false`、`total=2`，而 `groupCounts` 来自新图）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');

describe('B5686 · 2D 调试钩子主图释放', () => {
  it('register 会检查旧主图是否仍在文档里，脱离则清零面积', () => {
    expect(SRC).toContain('primaryEl.isConnected');
    expect(SRC).toContain('if (!primaryAlive) primary2dDebugArea = 0;');
  });

  it('有 release2dDebugMap 且卸载时调用（先 release 再 remove）', () => {
    expect(SRC).toContain('function release2dDebugMap(');
    expect(SRC).toContain('release2dDebugMap(map); map.remove();');
  });

  it('反证：旧写法（不检查存活直接比面积）不许原样回来', () => {
    // 旧的 `if (area > primary2dDebugArea) {` 仍存在但前面必须有存活检查
    const idx = SRC.indexOf('if (area > primary2dDebugArea)');
    expect(idx).toBeGreaterThan(0);
    const pre = SRC.slice(Math.max(0, idx - 400), idx);
    expect(pre).toContain('primaryEl.isConnected');
  });
});
