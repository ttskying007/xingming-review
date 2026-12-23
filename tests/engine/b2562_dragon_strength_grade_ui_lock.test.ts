/**
 * B2562 锁：龙脉强度分级/脉型 UI 出口补齐（⑥缺口·B 方向阴宅）
 *
 * ⑥数据完整性（差集扫描第 6 轮·风水族）：
 *   DragonVein.strengthGrade（gradeStrength 强/中/弱，dragon_vein.ts 产出）
 *   与 veinType（山龙/水龙等）引擎产、YinResultsPanel 龙脉等级块零消费——
 *   UI 只显示 strength 数值，分级语义与脉型对用户不可见。
 *
 * 同轮定性（诚实登记）：
 *   - FlyingStarChart/BazhaiChart：经 SchoolResult.details.chart 走 B2465
 *     泛渲染出口（对象一层展平），已通——设计内；
 *   - LuopanReading 三盘（天缝/人中/地正）：FengshuiLuopanSVG 以罗盘图形
 *     自绘三圈（红色系天盘等），图形替代文本字段——设计内；
 *   - DragonVein.pathFull/kaizhangAngle/gorgeWidthRatio：过峡/开帐 token 进
 *     terrainFeatureList 接 B1836 条文链（feature_match），已通——设计内。
 *
 * 锁：①引擎产出存续（gradeStrength/veinType 赋值不回退）；②UI 消费在位。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2562 龙脉分级 UI 出口锁', () => {
  it('引擎产出存续：strengthGrade/veinType 赋值在 dragon_vein.ts', () => {
    const eng = read('src/engine/fengshui/yin/dragon_vein.ts');
    expect(eng).toContain('vein.strengthGrade = gradeStrength(vein.strength);');
    expect(eng).toContain("vein.veinType = '山龙';");
    expect(eng).toContain("function gradeStrength(strength: number): '强' | '中' | '弱'");
  });

  it('UI 消费在位：龙脉强度行分级+脉型+B2562 锚', () => {
    const ui = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(ui).toContain('mainVein.strengthGrade');
    expect(ui).toContain('mainVein.veinType');
    expect(ui).toContain('B2562');
  });

  it('B2465 泛渲染出口存续：details 泛渲染块不回退', () => {
    const yang = read('src/components/panels/yang/YangResultCards.tsx');
    expect(yang).toContain('B2465');
    expect(yang).toContain('详细数据:');
  });
});
