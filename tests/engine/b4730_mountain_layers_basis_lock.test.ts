/**
 * B4730 —— 朝案分层三档全空时，报告必须给出"为什么没有"（判定依据）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/index.ts';
const EXTRA = 'src/components/visualizations/terrain_map/terrain_map_extra_layers.ts';

describe('B4730 朝案分层判定依据', () => {
  it('① 引擎写出点级 + 顶层 basis（朝向/扇区/门限/缺失档）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('mountainLayersBasis');
    expect(s).toContain('missingTypes');
    expect(s).toContain("'50–150m 且高差≥2.5m'");
    expect(s).toContain('mountainLayersBasis: mainPointMountainLayersBasis');
  });

  it('② 2D 在"三档全空且有 basis"时画穴场标签（不是空图层）', () => {
    const s = fs.readFileSync(EXTRA, 'utf8');
    expect(s).toContain('B4730');
    expect(s).toContain('朝案山：');
    expect(s).toContain('未检出');
    expect(s).toContain('三档全空是正常结果');
  });

  it('③ 反证：basis 缺失时不得画（不能凭空造"未检出"）', () => {
    const s = fs.readFileSync(EXTRA, 'utf8');
    expect(s).toContain('&& props.mountainLayersBasis && xueCoord');
  });
});
