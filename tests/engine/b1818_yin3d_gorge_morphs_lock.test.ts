/**
 * B1818（三百七十二）3D 过峡形态细分多点多色锁测试
 * 缺口：3D 阴宅地形引擎过峡仅渲染单点 df.gorge，未消费 2D 已有的
 * gorgeMorphs 形态细分（R15-T1.3 蜂腰/鹤膝/串珠/崩洪/一般，B155 产出链）。
 * 修复：buildDragonFeatureMarks 按形态多点多色渲染（≤5 点，与 2D slice(0,5) 同口径），
 * 无细分时回退单点（旧行为保底）；2D/3D 同步性缺口补齐。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ENGINE_SRC = readFileSync(
  resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);
const TERRAINMAP_SRC = readFileSync(
  resolve(__dirname, '../../src/components/visualizations/TerrainMap.tsx'),
  'utf-8',
);

describe('B1818 3D 过峡形态细分渲染（gorgeMorphs 消费）', () => {
  it('buildDragonFeatureMarks 消费 df.gorgeMorphs（非仅单点 df.gorge）', () => {
    expect(ENGINE_SRC).toContain('df.gorgeMorphs');
    expect(ENGINE_SRC).toContain('gorgeMorphList');
  });

  it('形态色映射对齐 2D MORPH_COLORS（蜂腰/鹤膝/串珠/崩洪/一般）', () => {
    // 2D: 蜂腰 #FF00FF / 鹤膝 #FF69B4 / 串珠 #DDA0DD / 崩洪 #FF4500 / 一般 #FF00FF
    expect(TERRAINMAP_SRC).toContain("蜂腰: '#FF00FF'");
    // 3D 同色值（number 字面量）
    expect(ENGINE_SRC).toContain('蜂腰: 0xff00ff');
    expect(ENGINE_SRC).toContain('鹤膝: 0xff69b4');
    expect(ENGINE_SRC).toContain('串珠: 0xdda0dd');
    expect(ENGINE_SRC).toContain('崩洪: 0xff4500');
    expect(ENGINE_SRC).toContain('一般: 0xff00ff');
  });

  it('上限 5 点与 2D 同口径（slice(0, 5)）', () => {
    expect(ENGINE_SRC).toMatch(/gorgeMorphs[\s\S]{0,160}slice\(0, 5\)/);
    expect(TERRAINMAP_SRC).toContain('.slice(0, 5)');
  });

  it('回退语义：gorgeMorphs 为空时保留原单点 df.gorge 渲染', () => {
    // else if (df.gorge) 分支仍在（旧行为保底）
    expect(ENGINE_SRC).toMatch(/else if \(df\.gorge\)/);
    expect(ENGINE_SRC).toContain("createTextSprite('过峡', 0xf97316)");
  });

  it('细分标签含形态名（过峡·{morph}）', () => {
    expect(ENGINE_SRC).toContain('过峡·${g.morph}');
  });

  it('每形态点仍挂 labelSprites（LOD 标签链不断）', () => {
    const block = ENGINE_SRC.slice(
      ENGINE_SRC.indexOf('const gorgeMorphList'),
      ENGINE_SRC.indexOf('束气：● 聚气球'),
    );
    expect(block).toContain('this.labelSprites.push');
  });
});

describe('B1818 数据链完整性（产出端无回归）', () => {
  it('GorgeMorphInfo 类型含 morph 形态字段与 desc 依据', () => {
    const typesSrc = readFileSync(
      resolve(__dirname, '../../src/engine/fengshui/types.ts'),
      'utf-8',
    );
    expect(typesSrc).toContain('export interface GorgeMorphInfo');
    expect(typesSrc).toMatch(/morph: '蜂腰' \| '鹤膝' \| '串珠' \| '崩洪' \| '一般'/);
    expect(typesSrc).toMatch(/gorgeMorphs\?: GorgeMorphInfo\[\]/);
  });
});
