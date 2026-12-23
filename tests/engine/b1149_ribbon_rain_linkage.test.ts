/**
 * B1149 永久测试：水流河道 ribbon 宽度随雨强联动（源码级锁）
 *
 * B1133 已联动水滴数量/大小（0.6+0.8·iNorm / 0.8+0.4·iNorm），但流向水带宽度
 * 仍为静态 `0.06 + 0.02 * cls` ⇒ 雨情切换时水带不响应，视觉物理不一致。
 * 本批：雨强归一 iNorm 提前计算（与 B1147 vSeedB1147/tSeedB1147 同处 hoist），
 * ribbonWidth = (0.06 + 0.02·cls) × (0.8 + 0.4·iNorm)——与水滴尺寸系数同口径；
 * 稳态流速不随雨强（B1131 理性公式线性），过水断面随雨强增大，口径诚实。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B1149 水带宽度雨强联动', () => {
  it('① ribbonWidth 随 iNorm 联动且与水滴尺寸系数同口径（0.8+0.4·iNorm）', () => {
    const src = ENG();
    expect(src).toContain('const ribbonWidth = (0.06 + 0.02 * cls) * (0.8 + 0.4 * iNorm)');
    expect(src).toContain('(0.088 + 0.019 * cls) * (0.8 + 0.4 * iNorm)');
    expect(src).not.toContain('const ribbonWidth = 0.06 + 0.02 * cls;');
  });

  it('② iNorm 单次定义（hoist 至水带构建前，无重复声明）', () => {
    const src = ENG();
    const defs = src.match(/const iNorm = Math\.min\(1, Math\.max\(0, \(flow\.intensityMmPerHour/g) ?? [];
    expect(defs.length).toBe(1);
    // 定义位置先于水带宽度使用（同行序校验：iNorm 定义行号 < ribbonWidth 行号）
    const defIdx = src.indexOf('const iNorm = Math.min(1');
    const useIdx = src.indexOf('const ribbonWidth = (0.06 + 0.02 * cls)');
    expect(defIdx).toBeGreaterThan(-1);
    expect(useIdx).toBeGreaterThan(defIdx);
  });

  it('③ 诚实口径注记在位（稳态流速不随雨强/过水断面联动说明）', () => {
    const src = ENG();
    expect(src).toContain('B1149：宽度随雨强联动');
    expect(src).toContain('过水断面随雨强增大');
  });
});
