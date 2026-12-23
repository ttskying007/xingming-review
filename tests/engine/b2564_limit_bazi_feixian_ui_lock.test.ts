/**
 * B2564 锁：七政限层八字维度+洞微飞限 UI 出口补齐（⑥缺口·差集第 8 轮）
 *
 * ⑥数据完整性（差集扫描第 8 轮·七政限层 LimitPeriod）：
 *   limitTenDeity（限干十神）/ limitTwelveChangsheng（十二长生）/
 *   limitShensha（限层神煞，processor_limit.ts L279/366/439 三处挂载）/
 *   annualLimitDetails（逐岁宿度明细含 B158 feixian 洞微飞限飞宫古名+引擎宫名+存疑 flag）
 *   引擎产、LifespanOrbitPanel 零消费——用户看不到洞微飞限逐岁飞宫与限层神煞。
 *
 * 修复：LifespanOrbitPanel activePeriod 详情补两块：
 *   ①限层八字维度条（十神/长生/神煞 badges）；
 *   ②洞微飞限逐岁飞宫网格（age/palaceName/mansionName/飞→palace，title 含 enginePalace/group/flag，前 16 岁）。
 *
 * 锁：①引擎挂载存续；②UI 消费+标题+B2564 锚；③feixian 消费（enginePalace 不丢失）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2564 限层八字+洞微飞限 UI 出口锁', () => {
  it('引擎挂载存续：processor_limit 三处挂载+types 字段不回退', () => {
    const eng = read('src/engine/processor_limit.ts');
    expect((eng.match(/limitTenDeity, limitTwelveChangsheng, limitShensha, annualLimitDetails/g) || []).length).toBeGreaterThanOrEqual(3);
    const types = read('src/engine/types.ts');
    expect(types).toContain('feixian?: { palace: string; enginePalace: string; group: string; flag?: string } | null;');
  });

  it('UI 消费在位：限层维度条+飞限网格+B2564 锚', () => {
    const ui = read('src/components/panels/LifespanOrbitPanel.tsx');
    expect(ui).toContain('activePeriod.limitTenDeity');
    expect(ui).toContain('activePeriod.limitTwelveChangsheng');
    expect(ui).toContain('activePeriod.limitShensha');
    expect(ui).toContain('activePeriod.annualLimitDetails');
    expect(ui).toContain('洞微飞限·逐岁飞宫');
    expect(ui).toContain('d.feixian.palace');
    expect(ui).toContain('d.feixian.enginePalace');
    expect((ui.match(/B2564/g) || []).length).toBeGreaterThanOrEqual(1);
  });

  it('feixian B158 产出链存续：getFeixianAtAge 接线不回退', () => {
    const eng = read('src/engine/processor_limit.ts');
    expect(eng).toContain('getFeixianAtAge');
    expect(eng).toContain('enginePalace: fx.enginePalace');
  });
});
