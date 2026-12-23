import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildXianShenshaForPeriod } from '../../src/engine/qizheng/qizheng_xianlun_shensha';

/**
 * B3360 — 限运神煞接线（空中空/太岁冲 进入流年面板）
 *
 * 目的：B3358 两法此前是「纯函数孤岛」（无调用方 → 用户看不到）；本轮接到限运段：
 *  引擎 QizhengLiunianStep.xianShenshaNotes + 面板「限运神煞（空中空·太岁冲）」区块。
 * 输入：命/身宫 + 限宫 + 原年柱 + 限段首年流年干支。
 */

const ENGINE = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf8');
const PANEL = readFileSync(join(__dirname, '../../src/components/visualizations/QizhengLiunianPanel.tsx'), 'utf8');

describe('B3360 限运神煞接线', () => {
  it('锁1：buildXianShenshaForPeriod 汇总两法（空中空 + 太岁冲 可同现）', () => {
    // 甲子年（空戌亥，太岁子）→ 限宫午 被流年午冲；限宫午不空
    const notes = buildXianShenshaForPeriod({
      mingGong: '丑', shenGong: '寅', limitGong: '午',
      natalGanzhi: '甲子', liunianGanzhi: '庚午',
    });
    const rules = notes.map((n) => n.rule);
    expect(rules).toContain('太岁冲');
  });

  it('锁2：同一限段可同时命中空中空（限宫犯原空+流空）', () => {
    const notes = buildXianShenshaForPeriod({
      mingGong: '丑', shenGong: '寅', limitGong: '戌',
      natalGanzhi: '甲子', liunianGanzhi: '庚午', // 两旬同空戌亥
    });
    expect(notes.map((n) => n.rule)).toContain('空中空');
  });

  it('锁3：引擎已接线（字段 + 构建调用 + 流年干支来源）', () => {
    expect(ENGINE).toContain('xianShenshaNotes?: XianShenshaNote[]');
    expect(ENGINE).toContain('xianShenshaNotes: buildXianNotesForYear(');
    expect(ENGINE).toContain('buildXianShenshaForPeriod({');
    expect(ENGINE).toContain('liunianGanzhi: liunianGZ');
  });

  it('锁4：面板有渲染出口（非孤儿字段）', () => {
    expect(PANEL).toContain('step.xianShenshaNotes');
    expect(PANEL).toContain('限运神煞（空中空·太岁冲）');
  });
});
