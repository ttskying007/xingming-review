/**
 * B2773c 永久测试：骨架卡对偶行**数据完整性明示锁**。
 * 背景（B2773 实机验证）：秦始皇陵 40km 窗分析——DEM 山脊 14 条后，龙脊对偶/入首对偶/
 * 等高线形态正常渲染，但「穴场排水」（siteDrainage.level=null：穴场无洼地）与
 * 「山径对偶」（trailRidge=null：OSM 无山径要素）整行静默消失，用户无法区分
 * 「无险/无要素」与「未计算」——违反数据完整性明示要求。
 * 锁：YinResultsPanel 渲染段必须有 null 分支明示文案（无险/未检出），且区分两种 null 语义。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const panelSrc = readFileSync(resolve(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');

describe('B2773c 骨架卡对偶行数据完整性明示', () => {
  it('锁1：穴场排水 null 分支显示「无险」并区分「未计算」', () => {
    expect(panelSrc).toContain('穴场排水（无险）');
    expect(panelSrc).toContain('穴场周边无洼地积聚，雨水自然外排');
    expect(panelSrc).toContain('穴场排水未计算（无穴点或网格超限）');
  });

  it('锁2：山径对偶 null 分支显示「未检出」并解释原因', () => {
    expect(panelSrc).toContain('山径对偶（未检出）');
    expect(panelSrc).toContain('OSM 无山径要素或无山脊参考');
  });

  it('锁3：有值行（level 渲染）语义不变——不因 null 分支弱化', () => {
    // 原有 level 分支保留：浸葬风险红色、贴合绿色
    expect(panelSrc).toContain("sk.siteDrainage.level === '浸葬风险' ? 'text-rose-400'");
    expect(panelSrc).toContain("sk.trailRidge.level === '贴合' ? 'text-emerald-400'");
  });
});
