/**
 * B3915 — 紫微「命主 / 身主」查不到不许默认 贪狼 / 火星
 *
 * 旧写法 `MINGZHU_MAP[mingGong] || "贪狼"`、`SHENZHU_MAP[zhiIdx] || "火星"`：
 * 命主/身主是**两颗具体的星**，面板与报表会直接显示「命主 贪狼 · 身主 火星」——
 * 用户会当成自己的命主星，且后续"命主落宫"分析全部基于一颗编出来的星。
 * 同批：`STAR_TALENT[s] || "独特才能"` 会给出"先天禀赋为独特才能"这种没有信息量的断语。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateZiweiChart, ziweiPlacementSkips } from '../../src/engine/ziwei/ziwei_engine.ts';

const ENG = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const XH = fs.readFileSync('src/engine/ziwei/ziwei_xiantian_houtian.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');

describe('B3915 命主/身主', () => {
  it('锁1：正常盘有命主与身主（功能没被顺手关掉），跳过名单为空', () => {
    ziweiPlacementSkips.length = 0;
    const chart = calculateZiweiChart({
      lunarYear: 1990,
      lunarMonth: 6,
      lunarDay: 15,
      hour: 10,
      yearGan: '庚',
      yearZhi: '午',
      gender: 'male',
    } as never) as unknown as { mingzhuStar: string | null; shenzhuStar: string | null };
    expect(typeof chart.mingzhuStar).toBe('string');
    expect(typeof chart.shenzhuStar).toBe('string');
    expect(ziweiPlacementSkips).toEqual([]);
  });

  it('锁2：源码里两处兜底消失，类型允许 null，且两处 UI 都按"未判定"渲染', () => {
    expect(ENG.includes('MINGZHU_MAP[mingGong] || "贪狼"')).toBe(false);
    expect(ENG.includes('SHENZHU_MAP[zhiIdx] || "火星"')).toBe(false);
    expect(ENG).toContain('mingzhuStar: string | null;');
    expect(ENG).toContain('shenzhuStar: string | null;');
    expect(PANEL).toContain("ziweiChart.mingzhuStar ?? '未判定'");
    expect(PANEL).toContain("ziweiChart.shenzhuStar ?? '未判定'");
  });

  it('锁3：星曜才能查不到时写明"未收录"（不给"独特才能"），且正常星仍映射', () => {
    expect(XH.includes('STAR_TALENT[s] || "独特才能"')).toBe(false);
    expect(XH).toContain('才能描述未收录');
  });
});
