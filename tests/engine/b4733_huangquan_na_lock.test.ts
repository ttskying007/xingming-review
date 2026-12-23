/**
 * B4733 —— 黄泉九星"不适用"也要说：8/24 坐山才有黄泉位。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EXTRA = 'src/components/visualizations/terrain_map/terrain_map_extra_layers.ts';
const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4733 黄泉不适用说明', () => {
  it('① 无黄泉且已知坐山时给一行说明（含 8/24 口径）', () => {
    const s = fs.readFileSync(EXTRA, 'utf8');
    expect(s).toContain('B4733');
    expect(s).toContain('不在八煞表');
    expect(s).toContain('8/24');
    expect(s).toContain('不存在黄泉方位');
  });

  it('② 坐山必须真的传进渲染函数（两处调用）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const hits = s.match(/renderExtraLayers\(L, getGroup, xuePoints\?\.\[0\]\?\.coordinates \?\? null, facing, \{/g) ?? [];
    expect(hits.length).toBe(2);
    const withSitting = s.match(/ancestorChain, sitting,/g) ?? [];
    expect(withSitting.length).toBe(2);
  });

  it('③ 反证：未知坐山时不得画（不能凭空说"不在表内"）', () => {
    const s = fs.readFileSync(EXTRA, 'utf8');
    expect(s).toContain('if (!props.huangQuan && props.sitting)');
  });
});
